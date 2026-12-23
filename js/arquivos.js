/* Arquivos anexados às anotações (imagens e PDFs): guarda e lê o conteúdo de cada arquivo no IndexedDB, confere o formato pelos primeiros bytes, reduz as fotos antes de guardar e faz a faxina do conteúdo que ficou sem ficha (as fichas, com nome, formato e lugar, ficam no localStorage: ver dados.js) */

/* ---------- Constantes ---------- */
const ARQ_BANCO = "anotaverso-arquivos";								// Nome do banco no IndexedDB
const ARQ_GAVETA = "conteudos";											// Nome da "gaveta" do banco onde fica o conteúdo de cada arquivo ({ id, blob, guardadoEm })
const ARQ_CHAVE_REDUZIR = "anotaverso-reduzir-fotos";					// Gaveta do localStorage com a escolha de reduzir as fotos ("0": desligado)
const ARQ_TAMANHO_MAXIMO = 25 * 1024 * 1024;							// Tamanho máximo de um arquivo guardado (25 MB)
const ARQ_TAMANHO_MAXIMO_FOTO = 60 * 1024 * 1024;						// Tamanho máximo de uma foto antes de ser reduzida (60 MB)
const ARQ_LADO_MAXIMO = 2000;											// Lado maior, em pixels, de uma foto reduzida
const ARQ_QUALIDADE_REDUZIDA = 0.85;									// Qualidade do JPEG de uma foto reduzida (de 0 a 1)
const ARQ_QUALIDADE_CONVERTIDA = 0.92;									// Qualidade do JPEG de uma foto HEIC convertida sem reduzir
const ARQ_ESPERA_DA_FAXINA = 10 * 60 * 1000;							// Conteúdo sem ficha só é apagado depois de 10 minutos (pode ser um arquivo sendo anexado agora, em outra aba)
const ARQ_ACEITOS = "image/*,application/pdf";							// O que o seletor de arquivos do sistema oferece (no celular: câmera, galeria e arquivos)
const ARQ_TIPOS = {														// Formatos guardados: extensão e descrição de cada um
	"image/jpeg": { extensao: "jpg", descricao: "Imagem JPEG" },
	"image/png": { extensao: "png", descricao: "Imagem PNG" },
	"image/gif": { extensao: "gif", descricao: "Imagem GIF" },
	"image/webp": { extensao: "webp", descricao: "Imagem WebP" },
	"application/pdf": { extensao: "pdf", descricao: "PDF" }
};

/* ---------- Estado ---------- */
let promessaDoBanco = null;												// Promessa do banco aberto (o banco é aberto uma vez só por página)
let protecaoJaPedida = false;											// A proteção contra limpeza automática já foi pedida nesta página?

/* ---------- Ajudantes ---------- */
// Função que diz se um formato é de imagem
function ehImagem(tipo) {
	return typeof tipo === "string" && tipo.startsWith("image/");		// "image/..." é imagem
}

// Função que devolve a extensão de um formato ("jpg", "pdf"...); formato desconhecido vira "bin"
function extensaoDoTipo(tipo) {
	return ARQ_TIPOS[tipo] ? ARQ_TIPOS[tipo].extensao : "bin";			// Extensão do formato
}

// Função que devolve a descrição de um formato ("Imagem PNG", "PDF"...)
function descricaoDoTipo(tipo) {
	return ARQ_TIPOS[tipo] ? ARQ_TIPOS[tipo].descricao : "Arquivo";		// Descrição do formato
}

// Função que escreve um tamanho em bytes do jeito que as pessoas leem ("850 KB", "3,4 MB")
function formatarTamanho(bytes) {
	if (!Number.isFinite(bytes) || bytes < 0) return "";				// Tamanho desconhecido
	if (bytes < 1024) return bytes + " bytes";							// Bem pequeno
	const kb = bytes / 1024;											// Em kilobytes
	if (kb < 1024) return Math.round(kb).toLocaleString("pt-BR") + " KB";	// Menos de 1 MB
	const mb = kb / 1024;												// Em megabytes
	if (mb < 1024) return mb.toLocaleString("pt-BR", { maximumFractionDigits: mb < 10 ? 1 : 0 }) + " MB";	// Menos de 1 GB (uma casa decimal abaixo de 10 MB)
	return (mb / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " GB";	// Gigabytes
}

// Função que monta o nome do arquivo guardado: o nome original (sem a pasta) com a extensão do formato final ("IMG_0001.HEIC" vira "IMG_0001.jpg")
function nomeDoArquivo(nomeOriginal, extensao) {
	let base = String(nomeOriginal || "").split(/[\\/]/).pop().trim();	// Nome sem a pasta, sem espaços nas pontas
	base = base.replace(/\.[A-Za-z0-9]{1,5}$/, "");						// Tira a extensão antiga, se houver
	if (base === "") base = "Arquivo";									// Sem nome: um nome genérico
	return base.slice(0, 190) + "." + extensao;							// Nome com a extensão (no máximo uns 200 caracteres)
}

/* ---------- Banco (IndexedDB) ---------- */
// Função que abre o banco dos arquivos (cria a gaveta na primeira vez); devolve uma promessa do banco aberto
function abrirBanco() {
	if (promessaDoBanco) return promessaDoBanco;						// Já aberto (ou abrindo): usa o mesmo
	promessaDoBanco = new Promise(function (resolver, rejeitar) {		// Abre o banco
		if (!window.indexedDB) {										// Navegador sem IndexedDB (ou bloqueado)
			rejeitar(new Error("Este navegador não permite guardar arquivos."));	// Avisa
			return;														// Para aqui
		}
		let pedido;														// Pedido de abertura
		// Alguns modos privados recusam na hora
		try {
			pedido = indexedDB.open(ARQ_BANCO, 1);						// Abre (ou cria) o banco, versão 1
		} catch (erro) {
			rejeitar(new Error("Este navegador não permite guardar arquivos."));	// Avisa
			return;														// Para aqui
		}
		pedido.onupgradeneeded = function () {							// Primeira vez (ou versão nova): cria a gaveta
			const banco = pedido.result;								// O banco
			if (!banco.objectStoreNames.contains(ARQ_GAVETA)) banco.createObjectStore(ARQ_GAVETA, { keyPath: "id" });	// Gaveta guardada pelo id do arquivo
		};
		pedido.onsuccess = function () {								// Abriu
			const banco = pedido.result;								// O banco
			banco.onversionchange = function () {						// Outra aba quer uma versão nova do banco: fecha este para não travar a outra
				banco.close();											// Fecha
				promessaDoBanco = null;									// Na próxima vez, abre de novo
			};
			resolver(banco);											// Entrega o banco
		};
		pedido.onerror = function () {									// Não abriu
			rejeitar(new Error("Não foi possível abrir o armazenamento de arquivos."));	// Avisa
		};
	});
	promessaDoBanco.catch(function () { promessaDoBanco = null; });		// Se falhou, a próxima tentativa abre de novo
	return promessaDoBanco;												// Promessa do banco
}

// Função que faz um pedido na gaveta e devolve uma promessa do resultado; "modo" é "readonly" ou "readwrite" e "fazer" recebe a gaveta e devolve o pedido (get, put, delete...)
async function usarGaveta(modo, fazer) {
	const banco = await abrirBanco();									// O banco aberto
	return new Promise(function (resolver, rejeitar) {					// Espera a transação terminar
		const transacao = banco.transaction(ARQ_GAVETA, modo);			// Transação na gaveta
		const pedido = fazer(transacao.objectStore(ARQ_GAVETA));		// O pedido
		transacao.oncomplete = function () { resolver(pedido ? pedido.result : undefined); };	// Terminou: entrega o resultado
		transacao.onerror = function () { rejeitar(transacao.error || new Error("Falha no armazenamento de arquivos.")); };	// Deu erro
		transacao.onabort = function () { rejeitar(transacao.error || new Error("Falha no armazenamento de arquivos.")); };	// Foi cancelada (por exemplo, sem espaço)
	});
}

// Função que troca o erro técnico do armazenamento por uma frase para o usuário
function erroDeGravacao(erro) {
	if (erro && erro.name === "QuotaExceededError") return new Error("Não há espaço para guardar este arquivo neste aparelho.");	// Sem espaço
	return new Error("Não foi possível guardar o arquivo neste navegador.");	// Outro problema
}

// Função que guarda o conteúdo de um arquivo com o id recebido (se já existir, troca)
async function guardarConteudo(id, blob) {
	// Guarda o Blob direto (o navegador guarda os bytes como estão, sem virar texto)
	try {
		await usarGaveta("readwrite", function (gaveta) { return gaveta.put({ id: id, blob: blob, guardadoEm: Date.now() }); });	// Guarda
		return;															// Deu certo
	} catch (erro) {
		if (!erro || erro.name !== "DataCloneError") throw erroDeGravacao(erro);	// Problema de espaço ou outro: avisa
	}
	// Navegadores antigos não guardam Blob no IndexedDB: guarda os bytes
	try {
		const bytes = await blob.arrayBuffer();							// Os bytes do arquivo
		await usarGaveta("readwrite", function (gaveta) { return gaveta.put({ id: id, bytes: bytes, tipo: blob.type, guardadoEm: Date.now() }); });	// Guarda
	} catch (erro) {
		throw erroDeGravacao(erro);										// Avisa
	}
}

// Função que lê o conteúdo de um arquivo; devolve o Blob ou null se ele não estiver neste aparelho
async function lerConteudo(id) {
	const registro = await usarGaveta("readonly", function (gaveta) { return gaveta.get(id); });	// O registro guardado (ou undefined)
	if (!registro) return null;											// Não está aqui
	if (registro.blob instanceof Blob) return registro.blob;			// Guardado como Blob
	if (registro.bytes) return new Blob([registro.bytes], { type: registro.tipo || "" });	// Guardado como bytes
	return null;														// Registro estranho: trata como ausente
}

// Função que apaga o conteúdo de um arquivo (se não existir, não faz nada)
async function apagarConteudo(id) {
	await usarGaveta("readwrite", function (gaveta) { return gaveta.delete(id); });	// Apaga
}

// Função que devolve os ids de todos os conteúdos guardados (sem ler os arquivos)
async function listarIdsDosConteudos() {
	const ids = await usarGaveta("readonly", function (gaveta) { return gaveta.getAllKeys(); });	// Só as chaves
	return ids || [];													// Lista (vazia se não houver nada)
}

// Função que diz se o conteúdo de um arquivo ainda é preciso: ele tem ficha ou foi apagado há pouco e ainda dá para desfazer (funções do dados.js)
function conteudoEmUso(id) {
	return carregar().arquivos.some(function (a) { return a.id === id; }) || id in lerArquivosEmEspera();	// Tem ficha ou está em espera
}

// Função que apaga o conteúdo que ficou sem ficha (de um planeta, pasta ou arquivo apagado), depois da espera de segurança; nunca lança erro
async function fazerFaxinaDosArquivos() {
	// O armazenamento pode estar indisponível: aí não há o que limpar
	try {
		const comFicha = new Set(carregar().arquivos.map(function (a) { return a.id; }));	// Ids que têm ficha (função do dados.js)
		const ids = await listarIdsDosConteudos();						// Ids guardados no banco
		const agora = Date.now();										// Hora atual
		for (const id of ids) {											// Para cada conteúdo guardado
			if (comFicha.has(id)) continue;								// Tem ficha: fica
			const registro = await usarGaveta("readonly", function (gaveta) { return gaveta.get(id); });	// Registro sem ficha
			if (registro && agora - (registro.guardadoEm || 0) < ARQ_ESPERA_DA_FAXINA) continue;	// Recente: pode ser um arquivo sendo anexado agora
			if (conteudoEmUso(id)) continue;							// O aviso "Desfazer" ainda está à mostra (ou a ficha acabou de voltar): fica
			await apagarConteudo(id);									// Apaga
		}
	} catch (erro) {
		// Nada a fazer: a faxina tenta de novo na próxima vez
	}
}

/* ---------- Espaço e proteção ---------- */
// Função que pede ao navegador para não apagar os dados deste site quando faltar espaço; devolve true (protegido), false (recusado) ou null (o navegador não oferece)
async function pedirProtecaoDosDados() {
	if (!navigator.storage || !navigator.storage.persist) return null;	// O navegador não oferece
	// Alguns navegadores recusam com erro
	try {
		if (await navigator.storage.persisted()) return true;			// Já está protegido
		return await navigator.storage.persist();						// Pede (alguns navegadores perguntam ao usuário)
	} catch (erro) {
		return null;													// Não deu para saber
	}
}

// Função que diz se os dados já estão protegidos: true, false ou null (o navegador não oferece)
async function protecaoDosDados() {
	if (!navigator.storage || !navigator.storage.persisted) return null;	// O navegador não oferece
	// Alguns navegadores recusam com erro
	try {
		return await navigator.storage.persisted();						// Protegido?
	} catch (erro) {
		return null;													// Não deu para saber
	}
}

// Função que devolve quanto o site usa e quanto pode usar: { usado, cota } em bytes, ou null se o navegador não informa
async function estimarEspaco() {
	if (!navigator.storage || !navigator.storage.estimate) return null;	// O navegador não informa
	// Alguns navegadores recusam com erro
	try {
		const estimativa = await navigator.storage.estimate();			// Estimativa do navegador
		return { usado: estimativa.usage || 0, cota: estimativa.quota || 0 };	// Usado e cota
	} catch (erro) {
		return null;													// Não deu para saber
	}
}

// Função que diz se as fotos são reduzidas ao anexar (ligado, a menos que o usuário tenha desligado na página de backup)
function reduzirFotosLigado() {
	// O localStorage pode estar bloqueado
	try {
		return localStorage.getItem(ARQ_CHAVE_REDUZIR) !== "0";			// Só "0" desliga
	} catch (erro) {
		return true;													// Na dúvida, reduz
	}
}

// Função que guarda a escolha de reduzir (ou não) as fotos ao anexar
function definirReduzirFotos(ligado) {
	// O localStorage pode estar cheio ou bloqueado
	try {
		localStorage.setItem(ARQ_CHAVE_REDUZIR, ligado ? "1" : "0");	// Guarda a escolha
	} catch (erro) {
		// Nada a fazer: vale só nesta página
	}
}

/* ---------- Formato e fotos ---------- */
// Função que descobre o formato de um arquivo pelos primeiros bytes (a extensão e o tipo que o sistema informa podem mentir); devolve o formato ou null se não for imagem nem PDF
// "image/heic" e "image/avif" são aceitos só na entrada: são convertidos para JPEG antes de guardar
async function descobrirTipo(blob) {
	const b = new Uint8Array(await blob.slice(0, 1024).arrayBuffer());	// Primeiros bytes
	const letras = function (inicio, fim) { return String.fromCharCode.apply(null, b.subarray(inicio, fim)); };	// Bytes como letras
	if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "image/jpeg";	// JPEG começa com FF D8 FF
	if (b[0] === 0x89 && letras(1, 4) === "PNG" && b[4] === 0x0D && b[5] === 0x0A && b[6] === 0x1A && b[7] === 0x0A) return "image/png";	// Assinatura do PNG
	if (letras(0, 6) === "GIF87a" || letras(0, 6) === "GIF89a") return "image/gif";	// GIF
	if (letras(0, 4) === "RIFF" && letras(8, 12) === "WEBP") return "image/webp";	// WebP
	if (letras(0, b.length).includes("%PDF-")) return "application/pdf";	// PDF (a marca pode vir depois de alguns bytes)
	if (letras(4, 8) === "ftyp") {										// Formatos da família do HEIC e do AVIF
		const marca = letras(8, 12);									// Marca do formato
		if (["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(marca)) return "image/heic";	// HEIC (fotos do iPhone)
		if (marca === "avif" || marca === "avis") return "image/avif";	// AVIF
	}
	return null;														// Outro formato: não aceito
}

// Função que abre (decodifica) uma imagem já virada do jeito certo (as fotos do celular guardam a rotação à parte); devolve { fonte, largura, altura, liberar } ou null se o navegador não conseguir abrir
async function decodificarImagem(blob) {
	if (typeof createImageBitmap === "function") {						// Jeito rápido
		for (const opcoes of [{ imageOrientation: "from-image" }, null]) {	// Primeiro pedindo a rotação da foto; se o navegador não conhecer a opção, sem ela
			try {
				const bitmap = opcoes ? await createImageBitmap(blob, opcoes) : await createImageBitmap(blob);	// Decodifica
				return { fonte: bitmap, largura: bitmap.width, altura: bitmap.height, liberar: function () { if (bitmap.close) bitmap.close(); } };	// Imagem pronta
			} catch (erro) {
				// Tenta do próximo jeito
			}
		}
	}
	const endereco = URL.createObjectURL(blob);							// Plano B: um <img> (o navegador aplica a rotação da foto sozinho)
	const imagem = new Image();											// Elemento de imagem
	// A imagem pode estar danificada ou num formato que o navegador não abre
	try {
		imagem.src = endereco;											// Carrega
		await imagem.decode();											// Espera decodificar
	} catch (erro) {
		URL.revokeObjectURL(endereco);									// Libera o endereço
		return null;													// Não abriu
	}
	return { fonte: imagem, largura: imagem.naturalWidth, altura: imagem.naturalHeight, liberar: function () { URL.revokeObjectURL(endereco); } };	// Imagem pronta
}

// Função que desenha a imagem num canvas, no máximo com "ladoMaximo" pixels no lado maior, e devolve { blob, largura, altura } no formato pedido (o novo arquivo não leva os dados escondidos da câmera, como a localização)
async function redesenharImagem(decodificada, tipo, qualidade, ladoMaximo) {
	const escala = Math.min(1, ladoMaximo / Math.max(decodificada.largura, decodificada.altura));	// Quanto encolher (1: não encolhe)
	const largura = Math.max(1, Math.round(decodificada.largura * escala));	// Largura final
	const altura = Math.max(1, Math.round(decodificada.altura * escala));	// Altura final
	const tela = document.createElement("canvas");						// Canvas de trabalho (fora da página)
	tela.width = largura;												// Largura
	tela.height = altura;												// Altura
	const pincel = tela.getContext("2d");								// Pincel 2D
	if (tipo === "image/jpeg") {										// JPEG não tem transparência
		pincel.fillStyle = "#fff";										// Fundo branco por baixo
		pincel.fillRect(0, 0, largura, altura);							// Pinta o fundo
	}
	pincel.imageSmoothingQuality = "high";								// Encolhe com a melhor qualidade que o navegador tiver
	pincel.drawImage(decodificada.fonte, 0, 0, largura, altura);		// Desenha a imagem no tamanho final
	const blob = await new Promise(function (resolver) { tela.toBlob(resolver, tipo, qualidade); });	// Gera o arquivo
	tela.width = 0;														// Solta a memória do canvas (importante no celular)
	tela.height = 0;													// Idem
	if (!blob) throw new Error("Não foi possível preparar a imagem.");	// O navegador não gerou o arquivo
	return { blob: blob, largura: largura, altura: altura };			// Arquivo pronto
}

// Função que confere e prepara um arquivo escolhido pelo usuário antes de guardar: confere o formato, converte fotos HEIC e reduz as fotos (se a opção estiver ligada)
// Devolve { blob, tipo, nome, largura, altura } ou lança um erro com a frase do problema
async function prepararArquivo(arquivo) {
	const nomeMostrado = "“" + (arquivo.name || "arquivo") + "”";		// Nome para as mensagens
	const tipoOriginal = await descobrirTipo(arquivo);					// Formato de verdade
	if (!tipoOriginal) throw new Error(nomeMostrado + " não é uma imagem (JPEG, PNG, GIF, WebP ou HEIC) nem um PDF.");	// Formato não aceito

	// PDF: guardado como veio
	if (tipoOriginal === "application/pdf") {
		if (arquivo.size > ARQ_TAMANHO_MAXIMO) throw new Error(nomeMostrado + " é grande demais (o máximo é " + formatarTamanho(ARQ_TAMANHO_MAXIMO) + ").");	// Grande demais
		return { blob: new Blob([arquivo], { type: tipoOriginal }), tipo: tipoOriginal, nome: nomeDoArquivo(arquivo.name, "pdf") };	// Pronto
	}

	// Imagem: abre para saber o tamanho e, se for o caso, redesenhar
	if (arquivo.size > ARQ_TAMANHO_MAXIMO_FOTO) throw new Error(nomeMostrado + " é grande demais (o máximo é " + formatarTamanho(ARQ_TAMANHO_MAXIMO_FOTO) + ").");	// Grande demais até para reduzir
	const decodificada = await decodificarImagem(arquivo);				// Imagem aberta (ou null)
	if (!decodificada) {												// O navegador não conseguiu abrir
		if (tipoOriginal === "image/heic" || tipoOriginal === "image/avif") throw new Error(nomeMostrado + " está num formato (HEIC/AVIF) que este navegador não abre. Converta a foto para JPEG antes de anexar.");	// HEIC fora do Safari
		throw new Error(nomeMostrado + " parece danificada: não foi possível abrir a imagem.");	// Imagem quebrada
	}
	// A imagem aberta ocupa memória: é solta no fim, dê certo ou não
	try {
		const reduzir = reduzirFotosLigado();							// A opção de reduzir está ligada?
		const ladoMaximo = reduzir ? ARQ_LADO_MAXIMO : Infinity;		// Lado maior permitido
		let pronto = null;												// Resultado: { blob, tipo, largura, altura }
		if (tipoOriginal === "image/heic" || tipoOriginal === "image/avif") {	// HEIC e AVIF: sempre viram JPEG (o Chrome não mostra HEIC)
			const novo = await redesenharImagem(decodificada, "image/jpeg", reduzir ? ARQ_QUALIDADE_REDUZIDA : ARQ_QUALIDADE_CONVERTIDA, ladoMaximo);	// Converte
			pronto = { blob: novo.blob, tipo: "image/jpeg", largura: novo.largura, altura: novo.altura };	// Resultado
		} else if (reduzir && tipoOriginal === "image/jpeg") {			// Foto JPEG com a opção ligada: sempre redesenha (encolhe e tira a localização e os outros dados da câmera)
			const novo = await redesenharImagem(decodificada, "image/jpeg", ARQ_QUALIDADE_REDUZIDA, ladoMaximo);	// Redesenha
			pronto = { blob: novo.blob, tipo: "image/jpeg", largura: novo.largura, altura: novo.altura };	// Resultado
		} else if (reduzir && (tipoOriginal === "image/png" || tipoOriginal === "image/webp") && Math.max(decodificada.largura, decodificada.altura) > ladoMaximo) {	// PNG ou WebP grande: encolhe no mesmo formato (mantém a transparência)
			const novo = await redesenharImagem(decodificada, tipoOriginal, undefined, ladoMaximo);	// Redesenha (o Safari pode devolver PNG no lugar de WebP)
			if (novo.blob.size < arquivo.size && ARQ_TIPOS[novo.blob.type]) pronto = { blob: novo.blob, tipo: novo.blob.type, largura: novo.largura, altura: novo.altura };	// Só vale se ficou menor
		}
		if (!pronto) pronto = { blob: new Blob([arquivo], { type: tipoOriginal }), tipo: tipoOriginal, largura: decodificada.largura, altura: decodificada.altura };	// Os outros casos (GIF, imagem pequena, opção desligada): guarda como veio
		if (pronto.blob.size > ARQ_TAMANHO_MAXIMO) throw new Error(nomeMostrado + " é grande demais (o máximo é " + formatarTamanho(ARQ_TAMANHO_MAXIMO) + ").");	// Grande demais mesmo assim
		pronto.nome = nomeDoArquivo(arquivo.name, extensaoDoTipo(pronto.tipo));	// Nome com a extensão do formato final
		return pronto;													// Pronto para guardar
	} finally {
		decodificada.liberar();											// Solta a imagem aberta
	}
}

// Função que anexa um arquivo a um planeta (pastaId null: direto no planeta): prepara, guarda o conteúdo no IndexedDB e cria a ficha no localStorage; devolve a ficha ou lança um erro com a frase do problema
async function anexarArquivo(arquivo, planetaId, pastaId) {
	const pronto = await prepararArquivo(arquivo);						// Confere e prepara
	const id = gerarId();												// Id novo (função do dados.js): o conteúdo e a ficha usam o mesmo
	await guardarConteudo(id, pronto.blob);								// Guarda o conteúdo primeiro (sem ficha, ele é apagado pela faxina se algo der errado)
	let ficha = null;													// Ficha criada
	// O localStorage pode recusar a gravação (por exemplo, se estiver cheio)
	try {
		ficha = criarArquivo(id, planetaId, pastaId, { nome: pronto.nome, tipo: pronto.tipo, tamanho: pronto.blob.size, largura: pronto.largura, altura: pronto.altura });	// Cria a ficha (função do dados.js)
	} catch (erro) {
		ficha = null;													// Não criou
	}
	if (!ficha) {														// Sem ficha, o conteúdo não serve para nada
		apagarConteudo(id).catch(function () {});						// Apaga o conteúdo (se falhar, a faxina apaga depois)
		throw new Error("Não foi possível salvar o arquivo aqui (armazenamento cheio, ou o lugar foi apagado em outra aba).");	// Avisa
	}
	if (!protecaoJaPedida) {											// Primeiro arquivo anexado nesta página
		protecaoJaPedida = true;										// Pede uma vez só
		pedirProtecaoDosDados();										// Pede ao navegador para não apagar os dados quando faltar espaço (sem esperar a resposta)
	}
	return ficha;														// Ficha do arquivo anexado
}
