/* Página de backup: exporta os dados para um arquivo .json e importa de outro aparelho, juntando pelo id (usa dados.js) */

/* ---------- Elementos e constantes ---------- */
const resumoLocal = document.querySelector("#resumo-local");					// <p> com a quantidade de itens deste aparelho
const botaoExportar = document.querySelector("#botao-exportar");				// Botão "Baixar backup"
const mensagemExportar = document.querySelector("#mensagem-exportar");			// Resultado da exportação
const campoArquivo = document.querySelector("#arquivo");						// <input type="file"> (invisível)
const mensagemImportar = document.querySelector("#mensagem-importar");			// Resultado da leitura e da importação
const caixaPrevia = document.querySelector("#previa");							// Caixa com o resumo do que a importação fará
const previaArquivo = document.querySelector("#previa-arquivo");				// Nome e data do arquivo escolhido
const previaContagens = document.querySelector("#previa-contagens");			// Lista de contagens por tipo
const previaIgnorados = document.querySelector("#previa-ignorados");			// Aviso sobre itens que não podem entrar
const previaAnotacoes = document.querySelector("#previa-anotacoes");			// Lista de anotações que entram ou são atualizadas
const botaoCancelarImportacao = document.querySelector("#botao-cancelar-importacao");	// Botão "Cancelar" da prévia
const botaoAplicarImportacao = document.querySelector("#botao-aplicar-importacao");		// Botão "Aplicar importação" da prévia
const FORMATO_BACKUP = "anotaverso";											// Nome que identifica um arquivo deste app
const VERSAO_BACKUP = 3;														// Versão do formato do arquivo (se o formato mudar um dia, sobe este número; a versão 2 acrescentou a vaga de cada anotação e a versão 3 acrescentou as pastas e as notas; arquivos das versões 1 e 2 continuam aceitos)
const TAMANHO_MAXIMO_BACKUP = 20 * 1024 * 1024;									// Tamanho máximo do arquivo aceito (20 MB)
const MAXIMO_ANOTACOES_NA_PREVIA = 10;											// Quantas anotações aparecem na lista da prévia
const MAXIMO_TAMANHO_ID = 200;													// Tamanho máximo de um id aceito
const TIPOS_DO_BACKUP = ["galaxias", "sistemas", "planetas", "pastas", "notas"];	// Os tipos de item do arquivo, em ordem (cada tipo só depende dos que vêm antes dele)

/* ---------- Estado ---------- */
let backupPendente = null;														// Conteúdo já validado do arquivo escolhido, esperando a confirmação (null quando não há)
let nomeDoArquivoPendente = "";													// Nome do arquivo escolhido (para mostrar na prévia)

/* ---------- Mensagens ---------- */
// Função que escreve uma mensagem num lugar; "aviso" true deixa a mensagem destacada (algo deu errado)
function escreverMensagem(lugar, texto, aviso) {
	lugar.textContent = texto;													// Texto da mensagem (textContent: texto seguro)
	lugar.classList.toggle("aviso", Boolean(aviso));							// O CSS destaca os avisos de problema
}

// Função que devolve "1 galáxia" ou "3 galáxias", conforme a quantidade
function contar(quantidade, singular, plural) {
	return quantidade + " " + (quantidade === 1 ? singular : plural);			// Número e palavra no singular ou no plural
}

// Função que atualiza a frase com a quantidade de itens guardados neste aparelho
function mostrarResumoLocal() {
	const dados = carregar();													// Tudo o que está salvo (função do dados.js)
	resumoLocal.textContent = "Neste aparelho: " + contar(dados.galaxias.length, "galáxia", "galáxias") + ", " + contar(dados.sistemas.length, "sistema", "sistemas") + ", " + contar(dados.planetas.length, "anotação", "anotações") + ", " + contar(dados.pastas.length, "pasta", "pastas") + " e " + contar(dados.notas.length, "nota", "notas") + ".";	// Frase com as cinco contagens
}

/* ---------- Exportar ---------- */
// Função que devolve a data de hoje, no horário do aparelho, como AAAA-MM-DD
function dataDeHoje() {
	const agora = new Date();													// Data e hora atuais
	const mes = String(agora.getMonth() + 1).padStart(2, "0");					// Mês com dois dígitos
	const dia = String(agora.getDate()).padStart(2, "0");						// Dia com dois dígitos
	return agora.getFullYear() + "-" + mes + "-" + dia;							// Data pronta
}

// Função que monta o conteúdo do arquivo de backup
function montarArquivoDeBackup() {
	const dados = carregar();													// Tudo o que está salvo (função do dados.js)
	return {																	// Objeto que vira o arquivo .json
		app: FORMATO_BACKUP,													// Identifica o app
		versao: VERSAO_BACKUP,													// Versão do formato
		exportadoEm: new Date().toISOString(),									// Quando o backup foi feito
		dados: { galaxias: dados.galaxias, sistemas: dados.sistemas, planetas: dados.planetas, pastas: dados.pastas, notas: dados.notas }	// Os dados em si
	};
}

// Função que baixa o arquivo de backup
function baixarBackup() {
	const dados = carregar();													// Tudo o que está salvo
	// Sem nada salvo, não há o que exportar
	if (dados.galaxias.length + dados.sistemas.length + dados.planetas.length === 0) {
		escreverMensagem(mensagemExportar, "Ainda não há nada para exportar.", true);	// Avisa
		return;																	// Nada a fazer
	}
	const texto = JSON.stringify(montarArquivoDeBackup(), null, 2);				// Conteúdo do arquivo, com recuo de 2 espaços para ficar legível
	const arquivo = new Blob([texto], { type: "application/json" });			// "Arquivo" na memória do navegador
	const endereco = URL.createObjectURL(arquivo);								// Endereço temporário desse arquivo
	const link = document.createElement("a");									// Link invisível usado para disparar o download
	link.href = endereco;														// Aponta para o arquivo temporário
	link.download = "anotaverso-" + dataDeHoje() + ".json";						// Nome do arquivo baixado
	document.body.appendChild(link);											// O link precisa estar na página para o clique funcionar em alguns navegadores
	link.click();																// Dispara o download
	link.remove();																// Tira o link da página
	setTimeout(function () { URL.revokeObjectURL(endereco); }, 1000);			// Depois de um instante, libera o arquivo temporário da memória
	escreverMensagem(mensagemExportar, "Backup baixado: " + link.download + ".", false);	// Avisa que deu certo
}

botaoExportar.addEventListener("click", baixarBackup);							// Clique em "Baixar backup"

/* ---------- Importar: leitura e validação ---------- */
// Função que lança um erro com a mensagem recebida (usada na validação para parar no primeiro problema)
function recusar(mensagem) {
	throw new Error(mensagem);													// A mensagem chega ao bloco catch de quem chamou
}

// Função que confere um id: texto não vazio e de tamanho razoável
function conferirId(valor, onde) {
	if (typeof valor !== "string" || valor === "" || valor.length > MAXIMO_TAMANHO_ID) recusar(onde + ": id ausente ou inválido.");	// Id ruim: recusa o arquivo
	return valor;																// Id bom
}

// Função que confere um nome: texto com alguma letra
function conferirNome(valor, onde) {
	if (typeof valor !== "string" || valor.trim() === "") recusar(onde + ": nome ausente ou vazio.");	// Nome ruim: recusa o arquivo
	return valor;																// Nome bom
}

// Função que devolve uma data (texto) ou "" se ela não existir; datas inválidas ficam como estão e são tratadas como muito antigas na comparação
function conferirData(valor) {
	return typeof valor === "string" ? valor : "";								// Só aceita texto
}

// Função que devolve a vaga de uma anotação (número inteiro a partir de 1) ou undefined se ela não existir ou for inválida: arquivos da versão 1 não têm vaga, e o dados.js dá uma vaga a quem ficar sem
function conferirVaga(valor) {
	return Number.isSafeInteger(valor) && valor >= 1 ? valor : undefined;		// Só aceita número inteiro a partir de 1
}

// Função que confere um id que pode faltar: devolve null se ele não existir (ou vier vazio) e o id conferido se existir; serve para a pasta onde uma pasta ou uma nota está (sem ela, o item fica direto no anotação)
function conferirIdOpcional(valor, onde) {
	if (valor === undefined || valor === null || valor === "") return null;		// Sem id: direto na anotação
	return conferirId(valor, onde);												// Com id: ele precisa ser válido
}

// Função que põe as pastas na ordem em que podem ser importadas: cada pasta depois da pasta onde ela está (quando as duas vêm no arquivo); pastas em ciclo ficam numa ordem qualquer (a importação as recusa)
function ordenarPastasPorPai(pastas) {
	const porId = new Map();													// Pastas do arquivo, achadas pelo id
	pastas.forEach(function (pasta) { porId.set(pasta.id, pasta); });			// Preenche o mapa
	const ordem = [];															// Resultado: as pastas em ordem
	const feitas = new Set();													// Ids que já estão no resultado
	const naSubida = new Set();													// Ids da subida em andamento (protege de ciclos)
	pastas.forEach(function (inicio) {											// Para cada pasta do arquivo
		const subida = [];														// A pasta e as de cima dela que ainda não estão no resultado
		let atual = inicio;														// Pasta em que a subida está
		while (atual && !feitas.has(atual.id) && !naSubida.has(atual.id)) {		// Enquanto houver pasta nova para anotar
			subida.push(atual);													// Anota a pasta
			naSubida.add(atual.id);												// Marca a passagem
			atual = atual.paiId ? porId.get(atual.paiId) : null;				// Sobe para a pasta de cima (se ela vier no arquivo)
		}
		while (subida.length > 0) {												// Descendo de novo: a mais de cima entra primeiro
			const pasta = subida.pop();											// Pasta que entra agora
			naSubida.delete(pasta.id);											// Terminou a passagem
			feitas.add(pasta.id);												// Agora ela está no resultado
			ordem.push(pasta);													// Coloca a pasta
		}
	});
	return ordem;																// Pastas em ordem
}

// Função que confere uma lista do arquivo, item por item, e devolve cópias limpas (só os campos conhecidos); "limpar" recebe o item e devolve a cópia
function conferirLista(lista, nomeDoTipo, limpar) {
	if (!Array.isArray(lista)) recusar("O arquivo não tem a lista de " + nomeDoTipo + ".");	// Sem lista: recusa
	const vistos = new Set();													// Ids já vistos nesta lista (para achar repetidos)
	return lista.map(function (item, posicao) {								// Para cada item da lista
		const onde = nomeDoTipo + ", item " + (posicao + 1);					// Texto que diz onde está o problema
		if (item === null || typeof item !== "object" || Array.isArray(item)) recusar(onde + ": formato inválido.");	// Item que não é um objeto: recusa
		const limpo = limpar(item, onde);										// Cópia limpa do item
		if (vistos.has(limpo.id)) recusar(onde + ": id repetido dentro do arquivo.");	// Id repetido: recusa
		vistos.add(limpo.id);													// Anota o id
		return limpo;															// Devolve a cópia
	});
}

// Função que lê o texto de um arquivo de backup e devolve { exportadoEm, galaxias, sistemas, planetas, pastas, notas } já validados; lança erro se algo estiver errado
function validarBackup(texto) {
	let bruto;																	// Conteúdo lido do arquivo
	// O texto pode não ser um JSON válido
	try {
		bruto = JSON.parse(texto);												// Transforma o texto em objeto
	} catch (erro) {
		recusar("O arquivo não é um JSON válido.");								// Recusa
	}
	if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto)) recusar("Este arquivo não é um backup do Universo de Anotações.");	// Não é um objeto: recusa
	if (bruto.app !== FORMATO_BACKUP) recusar("Este arquivo não é um backup do Universo de Anotações.");	// Não foi feito por este app: recusa
	if (!Number.isInteger(bruto.versao) || bruto.versao < 1) recusar("O arquivo não informa uma versão válida.");	// Versão inválida: recusa
	if (bruto.versao > VERSAO_BACKUP) recusar("Este backup foi feito por uma versão mais nova do app (versão " + bruto.versao + "). Atualize o app antes de importar.");	// Versão mais nova que a conhecida: recusa
	const dados = bruto.dados;													// Bloco com as listas
	if (dados === null || typeof dados !== "object") recusar("O arquivo não tem o bloco de dados.");	// Sem dados: recusa

	// Cada tipo de item é conferido e copiado só com os campos conhecidos
	const galaxias = conferirLista(dados.galaxias, "galáxias", function (item, onde) {	// Galáxias
		return { id: conferirId(item.id, onde), nome: conferirNome(item.nome, onde), criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	});
	const sistemas = conferirLista(dados.sistemas, "sistemas", function (item, onde) {	// Sistemas
		return { id: conferirId(item.id, onde), galaxiaId: conferirId(item.galaxiaId, onde), nome: conferirNome(item.nome, onde), criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	});
	const planetas = conferirLista(dados.planetas, "anotações", function (item, onde) {	// Anotações
		if (item.texto !== undefined && typeof item.texto !== "string") recusar(onde + ": texto inválido.");	// Texto que não é texto: recusa
		return { id: conferirId(item.id, onde), sistemaId: conferirId(item.sistemaId, onde), nome: conferirNome(item.nome, onde), texto: item.texto || "", vaga: conferirVaga(item.vaga), criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	});
	const listaDePastas = dados.pastas === undefined ? [] : dados.pastas;		// Arquivos das versões 1 e 2 não têm pastas
	const listaDeNotas = dados.notas === undefined ? [] : dados.notas;			// Arquivos das versões 1 e 2 não têm notas
	const pastas = ordenarPastasPorPai(conferirLista(listaDePastas, "pastas", function (item, onde) {	// Pastas (em ordem: cada pasta depois da pasta onde ela está)
		return { id: conferirId(item.id, onde), planetaId: conferirId(item.planetaId, onde), paiId: conferirIdOpcional(item.paiId, onde), nome: conferirNome(item.nome, onde), criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	}));
	const notas = conferirLista(listaDeNotas, "notas", function (item, onde) {	// Notas
		if (item.texto !== undefined && typeof item.texto !== "string") recusar(onde + ": texto inválido.");	// Texto que não é texto: recusa
		return { id: conferirId(item.id, onde), planetaId: conferirId(item.planetaId, onde), pastaId: conferirIdOpcional(item.pastaId, onde), nome: conferirNome(item.nome, onde), texto: item.texto || "", criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	});
	return { exportadoEm: typeof bruto.exportadoEm === "string" ? bruto.exportadoEm : "", galaxias: galaxias, sistemas: sistemas, planetas: planetas, pastas: pastas, notas: notas };	// Conteúdo validado
}

/* ---------- Importar: comparação ---------- */
// Função que transforma uma data (texto) em número para comparar; datas ausentes ou inválidas viram "muito antigas"
function tempoDaData(texto) {
	const tempo = Date.parse(texto);											// Milissegundos desde 1970 (ou NaN se a data for inválida)
	return Number.isNaN(tempo) ? -Infinity : tempo;								// Data inválida: mais antiga que qualquer outra
}

// Função que compara um item do arquivo com o do aparelho (se houver) e diz o que fazer: "nova", "atualizada" ou "igual" (nada a fazer)
function classificarItem(doArquivo, doAparelho, campos) {
	if (!doAparelho) return "nova";												// Não existe aqui: entra
	const diferente = campos.some(function (campo) { return (doArquivo[campo] || "") !== (doAparelho[campo] || ""); });	// Algum campo de conteúdo mudou?
	if (diferente && tempoDaData(doArquivo.atualizadoEm) > tempoDaData(doAparelho.atualizadoEm)) return "atualizada";	// Mudou e o arquivo é mais recente: atualiza
	return "igual";																// Igual, ou o do aparelho é igual/mais recente: não mexe
}

// Função que compara o conteúdo do arquivo com os dados do aparelho e devolve o plano da importação (sem alterar nada)
function calcularImportacao(dadosDoAparelho, backup) {
	const tipos = [																// Os cinco tipos, em ordem (cada tipo só depende dos que vêm antes: galáxia, sistema, anotação, pasta e nota)
		{ chave: "galaxias", campos: ["nome"], pais: [] },						// Galáxias não têm pai
		{ chave: "sistemas", campos: ["nome", "galaxiaId"], pais: [{ campo: "galaxiaId", tipo: "galaxias" }] },	// Sistema precisa da galáxia
		{ chave: "planetas", campos: ["nome", "texto", "sistemaId"], pais: [{ campo: "sistemaId", tipo: "sistemas" }] },	// Anotação precisa do sistema
		{ chave: "pastas", campos: ["nome", "planetaId", "paiId"], pais: [{ campo: "planetaId", tipo: "planetas" }, { campo: "paiId", tipo: "pastas", opcional: true }] },	// Pasta precisa da anotação e, se estiver dentro de outra pasta, dessa pasta
		{ chave: "notas", campos: ["nome", "texto", "planetaId", "pastaId"], pais: [{ campo: "planetaId", tipo: "planetas" }, { campo: "pastaId", tipo: "pastas", opcional: true }] }	// Nota precisa da anotação e, se estiver dentro de uma pasta, dessa pasta
	];
	const plano = {};															// Resultado: uma entrada por tipo
	const idsExistentes = {};													// Ids que existirão depois da importação, por tipo (os do aparelho mais os novos)
	tipos.forEach(function (tipo) {											// Para cada tipo
		const doAparelho = new Map();											// Itens do aparelho, achados pelo id
		(dadosDoAparelho[tipo.chave] || []).forEach(function (item) { doAparelho.set(item.id, item); });	// Preenche o mapa
		idsExistentes[tipo.chave] = new Set(doAparelho.keys());					// Começa com os ids do aparelho
		plano[tipo.chave] = { novas: [], atualizadas: [], iguais: 0, semOrigem: 0, campos: tipo.campos };	// Resultado deste tipo
		backup[tipo.chave].forEach(function (item) {							// Para cada item do arquivo
			// Os pais (galáxia, sistema, anotação e pasta) precisam existir no aparelho ou entrar junto; só a pasta onde uma pasta ou uma nota está pode faltar (então o item fica direto na anotação)
			const semPai = tipo.pais.some(function (pai) {						// Algum pai que falta?
				const valor = item[pai.campo];									// Id do pai
				if (pai.opcional && !valor) return false;						// Pai opcional que não foi informado: está tudo certo
				return !idsExistentes[pai.tipo].has(valor);						// O pai precisa existir (no aparelho ou entrando junto)
			});
			if (semPai) {														// Sem pai: não entra
				plano[tipo.chave].semOrigem++;									// Sem pai: não entra
				return;															// Passa para o próximo
			}
			const resultado = classificarItem(item, doAparelho.get(item.id), tipo.campos);	// O que fazer com este item
			if (resultado === "nova") {											// Item novo
				plano[tipo.chave].novas.push(item);								// Entra
				idsExistentes[tipo.chave].add(item.id);							// Passa a existir (seus filhos podem entrar)
			} else if (resultado === "atualizada") {							// Item mais recente no arquivo
				plano[tipo.chave].atualizadas.push(item);						// Atualiza o do aparelho
			} else {															// Nada a fazer
				plano[tipo.chave].iguais++;										// Conta como igual
			}
		});
	});
	return plano;																// Plano pronto
}

// Função que diz se o plano tem alguma coisa a fazer
function planoTemMudancas(plano) {
	return TIPOS_DO_BACKUP.some(function (chave) { return plano[chave].novas.length + plano[chave].atualizadas.length > 0; });	// Algum tipo com itens novos ou atualizados
}

// Função que aplica o plano aos dados do aparelho (altera o objeto recebido; quem chama salva)
function aplicarPlano(dados, plano) {
	TIPOS_DO_BACKUP.forEach(function (chave) {									// Para cada tipo
		const porId = new Map();												// Itens do aparelho, achados pelo id
		dados[chave].forEach(function (item) { porId.set(item.id, item); });	// Preenche o mapa
		plano[chave].novas.forEach(function (item) { dados[chave].push(item); });	// Itens novos vão para o fim da lista (na ordem do arquivo)
		plano[chave].atualizadas.forEach(function (item) {					// Itens atualizados
			const alvo = porId.get(item.id);									// O item do aparelho
			plano[chave].campos.forEach(function (campo) { alvo[campo] = item[campo]; });	// Copia os campos de conteúdo
			alvo.atualizadoEm = item.atualizadoEm;								// Copia a data de edição
			if (!alvo.criadoEm) alvo.criadoEm = item.criadoEm;					// Se o aparelho não tinha data de criação, aproveita a do arquivo
		});
	});
}

/* ---------- Importar: tela ---------- */
// Função que esconde e limpa a prévia
function limparPrevia() {
	backupPendente = null;														// Esquece o arquivo escolhido
	caixaPrevia.hidden = true;													// Esconde a caixa
	previaContagens.replaceChildren();											// Limpa as contagens
	previaAnotacoes.replaceChildren();											// Limpa a lista de anotações
	previaIgnorados.hidden = true;												// Esconde o aviso de ignorados
}

// Função que escreve uma linha de contagem na prévia (por exemplo, "Anotações: 3 novas, 1 atualizada")
function escreverContagem(rotulo, parte) {
	const li = document.createElement("li");									// Item da lista
	const textos = [];															// Pedaços da frase
	if (parte.novas.length > 0) textos.push(contar(parte.novas.length, "nova", "novas"));	// Quantas entram
	if (parte.atualizadas.length > 0) textos.push(contar(parte.atualizadas.length, "atualizada", "atualizadas"));	// Quantas mudam
	if (parte.iguais > 0) textos.push(contar(parte.iguais, "já igual", "já iguais"));	// Quantas já estão iguais
	li.textContent = rotulo + ": " + (textos.length > 0 ? textos.join(", ") : "nada");	// Frase da linha
	previaContagens.appendChild(li);											// Coloca na lista
}

// Função que mostra a prévia do que a importação fará
function mostrarPrevia(plano, backup) {
	previaContagens.replaceChildren();											// Limpa as contagens antigas
	previaAnotacoes.replaceChildren();											// Limpa a lista antiga
	let quando = "";															// Frase com a data do backup
	if (!Number.isNaN(Date.parse(backup.exportadoEm))) quando = ", feito em " + new Date(backup.exportadoEm).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });	// Data por extenso, se for válida
	previaArquivo.textContent = "Arquivo: " + nomeDoArquivoPendente + quando;	// Nome do arquivo e, se houver, a data

	escreverContagem("Galáxias", plano.galaxias);								// Linha das galáxias
	escreverContagem("Sistemas", plano.sistemas);								// Linha dos sistemas
	escreverContagem("Anotações", plano.planetas);								// Linha das anotações
	escreverContagem("Pastas", plano.pastas);									// Linha das pastas
	escreverContagem("Notas", plano.notas);										// Linha das notas

	// Itens que não podem entrar porque falta o lugar deles (a galáxia, o sistema, a anotação ou a pasta)
	const semOrigem = plano.sistemas.semOrigem + plano.planetas.semOrigem + plano.pastas.semOrigem + plano.notas.semOrigem;	// Total de itens sem origem
	previaIgnorados.hidden = semOrigem === 0;									// Só aparece se houver
	if (semOrigem > 0) previaIgnorados.textContent = contar(semOrigem, "item será ignorado", "itens serão ignorados") + ", porque o lugar deles (galáxia, sistema, anotação ou pasta) não está no arquivo nem neste aparelho.";	// Texto do aviso

	// Lista de algumas anotações e notas que entram ou mudam
	const lista = plano.planetas.novas.map(function (p) { return { nome: p.nome, etiqueta: "nova" }; }).concat(plano.planetas.atualizadas.map(function (p) { return { nome: p.nome, etiqueta: "atualizada" }; }), plano.notas.novas.map(function (n) { return { nome: n.nome, etiqueta: "nova" }; }), plano.notas.atualizadas.map(function (n) { return { nome: n.nome, etiqueta: "atualizada" }; }));	// Anotações e notas, novas e atualizadas
	lista.slice(0, MAXIMO_ANOTACOES_NA_PREVIA).forEach(function (linha) {		// Só as primeiras
		const li = document.createElement("li");								// Item da lista
		const nome = document.createElement("span");							// Nome da anotação
		nome.className = "previa-nome";											// O CSS corta nomes compridos
		nome.textContent = linha.nome;											// Nome (textContent: texto seguro)
		const etiqueta = document.createElement("span");						// Etiqueta "nova" ou "atualizada"
		etiqueta.className = "etiqueta";										// O CSS desenha a etiqueta
		etiqueta.textContent = linha.etiqueta;									// Texto da etiqueta
		li.append(nome, etiqueta);												// Coloca os dois no item
		previaAnotacoes.appendChild(li);										// Coloca na lista
	});
	if (lista.length > MAXIMO_ANOTACOES_NA_PREVIA) {							// Se há mais do que cabem na lista
		const li = document.createElement("li");								// Item com o resto
		li.className = "previa-resto";											// O CSS deixa mais discreto
		li.textContent = "e mais " + (lista.length - MAXIMO_ANOTACOES_NA_PREVIA) + "…";	// Quantas ficaram de fora
		previaAnotacoes.appendChild(li);										// Coloca na lista
	}
	botaoAplicarImportacao.hidden = !planoTemMudancas(plano);					// Sem mudanças, não há o que aplicar
	botaoAplicarImportacao.disabled = false;									// Botão pronto para uso
	caixaPrevia.hidden = false;													// Mostra a caixa
}

// Função chamada quando o usuário escolhe um arquivo: lê, valida e mostra a prévia
async function aoEscolherArquivo() {
	const arquivo = campoArquivo.files[0];										// O arquivo escolhido (ou undefined)
	if (!arquivo) return;														// Nada escolhido: nada a fazer
	limparPrevia();																// Esquece qualquer escolha anterior
	// Arquivos enormes não são lidos
	if (arquivo.size > TAMANHO_MAXIMO_BACKUP) {
		escreverMensagem(mensagemImportar, "O arquivo é grande demais (o máximo é 20 MB).", true);	// Avisa
		campoArquivo.value = "";												// Permite escolher de novo
		return;																	// Para aqui
	}
	let texto;																	// Conteúdo do arquivo
	// A leitura pode falhar (arquivo removido, sem permissão...)
	try {
		texto = await arquivo.text();											// Lê o arquivo como texto
	} catch (erro) {
		escreverMensagem(mensagemImportar, "Não foi possível ler o arquivo.", true);	// Avisa
		campoArquivo.value = "";												// Permite escolher de novo
		return;																	// Para aqui
	}
	campoArquivo.value = "";													// Permite escolher o mesmo arquivo de novo depois
	let backup;																	// Conteúdo validado
	// A validação lança erro com a mensagem do problema
	try {
		backup = validarBackup(texto);											// Confere o arquivo
	} catch (erro) {
		escreverMensagem(mensagemImportar, erro.message, true);					// Mostra o problema
		return;																	// Para aqui
	}
	backupPendente = backup;													// Guarda o conteúdo para quando o usuário confirmar
	nomeDoArquivoPendente = arquivo.name;										// Guarda o nome do arquivo
	const plano = calcularImportacao(carregar(), backup);						// Compara com o que há neste aparelho
	mostrarPrevia(plano, backup);												// Mostra o resumo
	// Mensagem conforme haja ou não o que importar
	if (planoTemMudancas(plano)) escreverMensagem(mensagemImportar, "Arquivo lido. Confira o resumo e confirme para importar.", false);	// Há o que importar
	else escreverMensagem(mensagemImportar, "Nada novo: este arquivo não tem nada que este aparelho já não tenha.", false);	// Nada a fazer
}

// Função chamada quando o usuário confirma: aplica a importação e salva
function aplicarImportacao() {
	if (!backupPendente) return;												// Sem arquivo escolhido: nada a fazer
	botaoAplicarImportacao.disabled = true;										// Evita clique duplo
	const dados = carregar();													// Dados atuais (podem ter mudado desde a prévia, por isso o plano é calculado de novo)
	const plano = calcularImportacao(dados, backupPendente);					// Plano com os dados de agora
	aplicarPlano(dados, plano);													// Altera o objeto em memória
	numerarVagas(dados);														// Dá vaga às anotações que vieram sem ela ou com vaga repetida (função do dados.js)
	repararPastasENotas(dados);													// Acerta o lugar das pastas e das notas (juntar dois aparelhos pode formar um ciclo de pastas; função do dados.js)
	// O localStorage pode recusar a gravação (por exemplo, se estiver cheio); como é uma gravação só, nada fica pela metade
	try {
		salvar(dados);															// Grava tudo de uma vez (função do dados.js)
	} catch (erro) {
		botaoAplicarImportacao.disabled = false;								// Libera o botão para tentar de novo
		escreverMensagem(mensagemImportar, "Não foi possível salvar: o armazenamento do navegador pode estar cheio. Nada foi alterado.", true);	// Avisa
		return;																	// Para aqui
	}
	const resumo = [];															// Pedaços da mensagem final
	if (TIPOS_DO_BACKUP.some(function (chave) { return plano[chave].novas.length > 0; })) resumo.push(contar(plano.galaxias.novas.length, "galáxia nova", "galáxias novas") + ", " + contar(plano.sistemas.novas.length, "sistema novo", "sistemas novos") + ", " + contar(plano.planetas.novas.length, "anotação nova", "anotações novas") + ", " + contar(plano.pastas.novas.length, "pasta nova", "pastas novas") + " e " + contar(plano.notas.novas.length, "nota nova", "notas novas"));	// O que entrou
	const atualizadas = TIPOS_DO_BACKUP.reduce(function (soma, chave) { return soma + plano[chave].atualizadas.length; }, 0);	// Quantos itens foram atualizados
	if (atualizadas > 0) resumo.push(contar(atualizadas, "item atualizado", "itens atualizados"));	// O que foi atualizado
	limparPrevia();																// Esconde a prévia
	mostrarResumoLocal();														// Atualiza as contagens deste aparelho
	escreverMensagem(mensagemImportar, "Importação concluída: " + (resumo.length > 0 ? resumo.join("; ") : "nada mudou") + ".", false);	// Mensagem final
}

campoArquivo.addEventListener("change", aoEscolherArquivo);						// Escolha de arquivo
botaoAplicarImportacao.addEventListener("click", aplicarImportacao);			// Clique em "Aplicar importação"
botaoCancelarImportacao.addEventListener("click", function () {					// Clique em "Cancelar"
	limparPrevia();																// Esquece o arquivo
	escreverMensagem(mensagemImportar, "Importação cancelada. Nada foi alterado.", false);	// Avisa
});

/* ---------- Início ---------- */
mostrarResumoLocal();															// Mostra as contagens assim que a página abre