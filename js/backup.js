/* Página de backup: exporta os dados num .json (backup leve) ou num .zip com os arquivos anexados (backup completo), importa de outro aparelho juntando pelo id e mostra o espaço usado (usa dados.js, arquivos.js e zip.js) */

/* ---------- Elementos e constantes ---------- */
const botaoVoltar = document.querySelector("#voltar");							// Seta da barra do topo
const resumoLocal = document.querySelector("#resumo-local");					// <p> com a quantidade de itens deste aparelho
const botaoExportar = document.querySelector("#botao-exportar");				// Botão "Baixar backup leve"
const botaoExportarCompleto = document.querySelector("#botao-exportar-completo");	// Botão "Preparar backup completo"
const caixaBackupPronto = document.querySelector("#backup-pronto");				// Caixa que aparece quando o backup completo fica pronto
const textoBackupPronto = document.querySelector("#texto-backup-pronto");		// Frase com o nome e o tamanho do backup pronto
const linkBaixarCompleto = document.querySelector("#link-baixar-completo");		// Link "Baixar" do backup completo
const botaoCompartilharCompleto = document.querySelector("#botao-compartilhar-completo");	// Botão "Compartilhar" do backup completo (só onde o aparelho permite)
const mensagemLeve = document.querySelector("#mensagem-leve");					// Resultado do backup leve
const mensagemExportar = document.querySelector("#mensagem-exportar");			// Andamento e problemas do backup completo
const campoArquivo = document.querySelector("#arquivo");						// <input type="file"> (invisível)
const mensagemImportar = document.querySelector("#mensagem-importar");			// Resultado da leitura e da importação
const caixaPrevia = document.querySelector("#previa");							// Caixa com o resumo do que a importação fará
const previaArquivo = document.querySelector("#previa-arquivo");				// Nome e data do arquivo escolhido
const previaContagens = document.querySelector("#previa-contagens");			// Lista de contagens por tipo
const previaIgnorados = document.querySelector("#previa-ignorados");			// Aviso sobre itens que não podem entrar
const previaConteudos = document.querySelector("#previa-conteudos");			// O que acontece com o conteúdo dos arquivos anexados
const previaAnotacoes = document.querySelector("#previa-anotacoes");			// Lista de anotações que entram ou são atualizadas
const botaoCancelarImportacao = document.querySelector("#botao-cancelar-importacao");	// Botão "Cancelar" da prévia
const botaoAplicarImportacao = document.querySelector("#botao-aplicar-importacao");		// Botão "Aplicar importação" da prévia
const espacoArquivos = document.querySelector("#espaco-arquivos");				// Quantos arquivos estão anexados e quanto somam
const espacoNavegador = document.querySelector("#espaco-navegador");			// Quanto o navegador usa e quanto pode usar
const espacoProtecao = document.querySelector("#espaco-protecao");				// Se os dados estão protegidos contra a limpeza automática
const botaoProtecao = document.querySelector("#botao-protecao");				// Botão "Pedir proteção ao navegador"
const mensagemProtecao = document.querySelector("#mensagem-protecao");			// Resultado do pedido de proteção
const avisoIphone = document.querySelector("#aviso-iphone");					// Aviso dos 7 dias do Safari (só no iPhone e no iPad)
const notaAppInstalado = document.querySelector("#nota-app-instalado");			// Nota sobre o app instalado na Tela de Início (só no iPhone e no iPad)
const caixaReduzirFotos = document.querySelector("#reduzir-fotos");				// Caixinha "Reduzir as fotos ao anexar"
const FORMATO_BACKUP = "anotaverso";											// Nome que identifica um arquivo deste app
const VERSAO_BACKUP = 4;														// Versão do formato do arquivo (se o formato mudar um dia, sobe este número; a versão 2 acrescentou a vaga de cada anotação, a 3 as pastas e as notas e a 4 as fichas dos arquivos anexados; arquivos das versões anteriores continuam aceitos)
const TAMANHO_MAXIMO_BACKUP = 20 * 1024 * 1024;									// Tamanho máximo do .json aceito (20 MB), sozinho ou dentro do .zip
const NOME_DO_JSON_NO_ZIP = "anotaverso.json";									// Nome do .json dentro do .zip do backup completo
const MAXIMO_ANOTACOES_NA_PREVIA = 10;											// Quantas anotações aparecem na lista da prévia
const MAXIMO_TAMANHO_ID = 200;													// Tamanho máximo de um id aceito
const TIPOS_DO_BACKUP = ["galaxias", "sistemas", "planetas", "pastas", "notas", "arquivos"];	// Os tipos de item do arquivo, em ordem (cada tipo só depende dos que vêm antes dele)
const EH_IPHONE = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);	// iPhone ou iPad (o iPad novo se apresenta como Mac, mas tem tela de toque)
const ABERTO_COMO_APP = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;	// Aberto pelo ícone da Tela de Início, como app

/* ---------- Estado ---------- */
let backupPendente = null;														// Conteúdo já validado do arquivo escolhido, esperando a confirmação (null quando não há)
let nomeDoArquivoPendente = "";													// Nome do arquivo escolhido (para mostrar na prévia)
let zipPendente = null;															// Quando o arquivo escolhido é um .zip: { arquivo, indice } (null para .json)
let enderecoDoBackupPronto = null;												// Endereço temporário do backup completo pronto
let backupParaCompartilhar = null;												// O backup completo pronto, para o "Compartilhar" (File)

/* ---------- Voltar ---------- */
// Função que diz se esta página foi aberta a partir da tela do Universo (que também mostra as galáxias e os sistemas)
function veioDoUniverso() {
	// Sem página anterior, o endereço dela é vazio e o "new URL" recusa
	try {
		const origem = new URL(document.referrer);								// Página anterior
		const universo = new URL("index.html", location.href);					// Endereço do Universo
		return origem.origin === universo.origin && (origem.pathname === universo.pathname || origem.pathname === new URL("./", location.href).pathname);	// Mesmo site e mesma página (com ou sem o "index.html" escrito)
	} catch (erro) {
		return false;															// Aberta direto (por um favorito, por exemplo)
	}
}

// Clique na seta: volta para a tela de onde a pessoa veio (a galáxia ou o sistema continuam abertos); sem ela, o link abre o Universo
botaoVoltar.addEventListener("click", function (evento) {						// Evento de clique
	if (evento.button !== 0 || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.metaKey) return;	// Clique especial: o navegador abre o link do jeito dele
	if (!veioDoUniverso() || history.length < 2) return;						// Não há para onde voltar: segue o link
	evento.preventDefault();													// Não abre o link...
	history.back();																// ...volta no histórico (o mesmo que o voltar do Android)
});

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

// Função que soma o tamanho (em bytes) de uma lista de fichas de arquivos
function somarTamanhos(fichas) {
	return fichas.reduce(function (soma, ficha) { return soma + (ficha.tamanho || 0); }, 0);	// Soma
}

// Função que atualiza a frase com a quantidade de itens guardados neste aparelho
function mostrarResumoLocal() {
	const dados = carregar();													// Tudo o que está salvo (função do dados.js)
	resumoLocal.textContent = "Neste aparelho: " + contar(dados.galaxias.length, "galáxia", "galáxias") + ", " + contar(dados.sistemas.length, "sistema", "sistemas") + ", " + contar(dados.planetas.length, "anotação", "anotações") + ", " + contar(dados.pastas.length, "pasta", "pastas") + ", " + contar(dados.notas.length, "nota", "notas") + " e " + contar(dados.arquivos.length, "arquivo", "arquivos") + (dados.arquivos.length > 0 ? " (" + formatarTamanho(somarTamanhos(dados.arquivos)) + ")" : "") + ".";	// Frase com as seis contagens
}

/* ---------- Exportar ---------- */
// Função que devolve a data de hoje, no horário do aparelho, como AAAA-MM-DD
function dataDeHoje() {
	const agora = new Date();													// Data e hora atuais
	const mes = String(agora.getMonth() + 1).padStart(2, "0");					// Mês com dois dígitos
	const dia = String(agora.getDate()).padStart(2, "0");						// Dia com dois dígitos
	return agora.getFullYear() + "-" + mes + "-" + dia;							// Data pronta
}

// Função que monta o conteúdo do .json do backup (o mesmo no backup leve e dentro do .zip do completo)
function montarArquivoDeBackup(dados) {
	return {																	// Objeto que vira o arquivo .json
		app: FORMATO_BACKUP,													// Identifica o app
		versao: VERSAO_BACKUP,													// Versão do formato
		exportadoEm: new Date().toISOString(),									// Quando o backup foi feito
		dados: { galaxias: dados.galaxias, sistemas: dados.sistemas, planetas: dados.planetas, pastas: dados.pastas, notas: dados.notas, arquivos: dados.arquivos }	// Os dados em si (dos arquivos, só as fichas)
	};
}

// Função que devolve o caminho de um arquivo anexado dentro do .zip ("arquivos/<id>.jpg")
function caminhoNoZip(ficha) {
	return "arquivos/" + ficha.id + "." + extensaoDoTipo(ficha.tipo);			// Pasta, id e extensão (extensaoDoTipo é do arquivos.js)
}

// Função que diz se há algo para exportar
function haAlgoParaExportar(dados) {
	return dados.galaxias.length + dados.sistemas.length + dados.planetas.length > 0;	// Pelo menos uma galáxia, sistema ou anotação
}

// Função que baixa o backup leve (.json, sem o conteúdo dos arquivos)
function baixarBackup() {
	const dados = carregar();													// Tudo o que está salvo
	// Sem nada salvo, não há o que exportar
	if (!haAlgoParaExportar(dados)) {
		escreverMensagem(mensagemLeve, "Ainda não há nada para exportar.", true);	// Avisa
		return;																	// Nada a fazer
	}
	const texto = JSON.stringify(montarArquivoDeBackup(dados), null, 2);		// Conteúdo do arquivo, com recuo de 2 espaços para ficar legível
	const arquivo = new Blob([texto], { type: "application/json" });			// "Arquivo" na memória do navegador
	const endereco = URL.createObjectURL(arquivo);								// Endereço temporário desse arquivo
	const link = document.createElement("a");									// Link invisível usado para disparar o download
	link.href = endereco;														// Aponta para o arquivo temporário
	link.download = "anotaverso-" + dataDeHoje() + ".json";						// Nome do arquivo baixado
	document.body.appendChild(link);											// O link precisa estar na página para o clique funcionar em alguns navegadores
	link.click();																// Dispara o download
	link.remove();																// Tira o link da página
	setTimeout(function () { URL.revokeObjectURL(endereco); }, 1000);			// Depois de um instante, libera o arquivo temporário da memória
	const deFora = dados.arquivos.length > 0 ? " " + contar(dados.arquivos.length, "arquivo anexado ficou", "arquivos anexados ficaram") + " de fora: para levá-los, use o backup completo." : "";	// Lembrete dos arquivos
	escreverMensagem(mensagemLeve, "Backup leve baixado: " + link.download + "." + deFora, false);	// Avisa que deu certo
}

// Função que esconde a caixa do backup completo pronto e solta o arquivo da memória
function limparBackupPronto() {
	caixaBackupPronto.hidden = true;											// Esconde a caixa
	if (enderecoDoBackupPronto) URL.revokeObjectURL(enderecoDoBackupPronto);	// Libera o endereço temporário
	enderecoDoBackupPronto = null;												// Sem endereço
	backupParaCompartilhar = null;												// Nada a compartilhar
	linkBaixarCompleto.removeAttribute("href");									// Sem destino
	botaoCompartilharCompleto.hidden = true;									// Esconde "Compartilhar"
}

// Função que prepara o backup completo (.zip com o .json e o conteúdo de cada arquivo) e mostra os botões "Baixar" e "Compartilhar"
// O .zip é montado arquivo por arquivo, sem ler tudo para a memória de uma vez (importante no celular)
async function prepararBackupCompleto() {
	const dados = carregar();													// Tudo o que está salvo
	if (!haAlgoParaExportar(dados)) {											// Nada a exportar
		escreverMensagem(mensagemExportar, "Ainda não há nada para exportar.", true);	// Avisa
		return;																	// Para aqui
	}
	limparBackupPronto();														// Esquece o backup preparado antes
	const rotulo = botaoExportarCompleto.textContent;							// Texto do botão, para devolver no fim
	botaoExportarCompleto.disabled = true;										// Evita preparar dois ao mesmo tempo
	botaoExportarCompleto.textContent = "Preparando…";							// O próprio botão mostra que está trabalhando
	escreverMensagem(mensagemExportar, "Preparando o backup completo…", false);	// Progresso
	// Ler os arquivos e montar o .zip pode falhar (armazenamento indisponível, backup grande demais)
	try {
		let guardados = new Set();												// Ids dos conteúdos que estão neste aparelho
		// O armazenamento de arquivos pode estar indisponível: aí o .zip leva só o .json
		try {
			guardados = new Set(await listarIdsDosConteudos());					// Ids guardados (função do arquivos.js)
		} catch (erro) {
			guardados = new Set();												// Nenhum
		}
		const texto = JSON.stringify(montarArquivoDeBackup(dados), null, 2);	// O .json, igual ao do backup leve
		const entradas = [{ nome: NOME_DO_JSON_NO_ZIP, conteudo: new Blob([texto], { type: "application/json" }) }];	// Primeiro arquivo do .zip: o .json
		let faltando = 0;														// Arquivos cuja ficha existe, mas o conteúdo não está neste aparelho
		for (const ficha of dados.arquivos) {									// Para cada arquivo anexado
			let blob = null;													// Conteúdo
			if (guardados.has(ficha.id)) blob = await lerConteudo(ficha.id);	// Lê (função do arquivos.js)
			if (!blob) {														// Não está aqui (veio de um backup leve, por exemplo)
				faltando++;														// Conta
				continue;														// Segue sem ele
			}
			entradas.push({ nome: caminhoNoZip(ficha), conteudo: blob });		// Entra no .zip
		}
		const zip = await montarZip(entradas, function (feitos, total) {		// Monta o .zip (função do zip.js)
			escreverMensagem(mensagemExportar, "Preparando o backup completo… " + feitos + " de " + total, false);	// Progresso
		});
		const nome = "anotaverso-completo-" + dataDeHoje() + ".zip";			// Nome do arquivo
		enderecoDoBackupPronto = URL.createObjectURL(zip);						// Endereço temporário do .zip
		linkBaixarCompleto.href = enderecoDoBackupPronto;						// "Baixar" aponta para ele...
		linkBaixarCompleto.download = nome;										// ...e salva com este nome
		// Alguns navegadores não criam File
		try {
			const arquivo = new File([zip], nome, { type: "application/zip" });	// O .zip com nome, para compartilhar
			if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {	// O aparelho sabe compartilhar este arquivo (iPhone, em geral)
				backupParaCompartilhar = arquivo;								// Guarda
				botaoCompartilharCompleto.hidden = false;						// Mostra "Compartilhar"
			}
		} catch (erro) {
			// Sem "Compartilhar": o "Baixar" continua
		}
		textoBackupPronto.textContent = "Pronto: " + nome + " (" + formatarTamanho(zip.size) + ")." + (faltando > 0 ? " " + contar(faltando, "arquivo não está", "arquivos não estão") + " neste aparelho e " + (faltando === 1 ? "ficou" : "ficaram") + " de fora." : "");	// Nome, tamanho e o que ficou de fora
		caixaBackupPronto.hidden = false;										// Mostra a caixa
		escreverMensagem(mensagemExportar, "", false);							// Sem mensagem de progresso
		if (document.activeElement === document.body || document.activeElement === botaoExportarCompleto) linkBaixarCompleto.focus();	// O foco vai para o próximo passo, "Baixar" (os leitores de tela leem o nome e o tamanho), se a pessoa não foi para outro lugar enquanto esperava
		caixaBackupPronto.scrollIntoView({ block: "nearest" });					// E a caixa inteira fica à vista
	} catch (erro) {
		escreverMensagem(mensagemExportar, erro.message || "Não foi possível preparar o backup completo.", true);	// Avisa o problema
	} finally {
		botaoExportarCompleto.textContent = rotulo;								// Devolve o texto
		botaoExportarCompleto.disabled = false;									// Libera o botão
	}
}

botaoExportar.addEventListener("click", baixarBackup);							// Clique em "Baixar backup leve"
botaoExportarCompleto.addEventListener("click", prepararBackupCompleto);		// Clique em "Preparar backup completo"
botaoCompartilharCompleto.addEventListener("click", function () {				// Clique em "Compartilhar": menu do sistema (no iPhone, "Salvar em Arquivos")
	if (!backupParaCompartilhar) return;										// Nada a compartilhar
	navigator.share({ files: [backupParaCompartilhar], title: backupParaCompartilhar.name }).catch(function (erro) {	// Abre o menu
		if (erro && erro.name !== "AbortError") escreverMensagem(mensagemExportar, "Não foi possível compartilhar. Use o botão Baixar.", true);	// Desistir não é problema; outro erro, sim
	});
});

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

// Função que diz se uma medida de imagem (largura ou altura, em pixels) é válida
function medidaValida(valor) {
	return Number.isSafeInteger(valor) && valor >= 1 && valor <= 100000;		// Inteiro positivo de tamanho razoável
}

// Função que confere um id que pode faltar: devolve null se ele não existir (ou vier vazio) e o id conferido se existir; serve para a pasta onde uma pasta, uma nota ou um arquivo está (sem ela, o item fica direto na anotação)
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

// Função que lê o texto de um arquivo de backup e devolve { exportadoEm, galaxias, sistemas, planetas, pastas, notas, arquivos } já validados; lança erro se algo estiver errado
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
	const listaDeArquivos = dados.arquivos === undefined ? [] : dados.arquivos;	// Arquivos das versões 1 a 3 não têm arquivos anexados
	const pastas = ordenarPastasPorPai(conferirLista(listaDePastas, "pastas", function (item, onde) {	// Pastas (em ordem: cada pasta depois da pasta onde ela está)
		return { id: conferirId(item.id, onde), planetaId: conferirId(item.planetaId, onde), paiId: conferirIdOpcional(item.paiId, onde), nome: conferirNome(item.nome, onde), criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	}));
	const notas = conferirLista(listaDeNotas, "notas", function (item, onde) {	// Notas
		if (item.texto !== undefined && typeof item.texto !== "string") recusar(onde + ": texto inválido.");	// Texto que não é texto: recusa
		return { id: conferirId(item.id, onde), planetaId: conferirId(item.planetaId, onde), pastaId: conferirIdOpcional(item.pastaId, onde), nome: conferirNome(item.nome, onde), texto: item.texto || "", criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
	});
	const arquivos = conferirLista(listaDeArquivos, "arquivos", function (item, onde) {	// Fichas dos arquivos anexados
		if (!ARQ_TIPOS[item.tipo]) recusar(onde + ": formato de arquivo desconhecido.");	// Só os formatos que o app guarda (ARQ_TIPOS é do arquivos.js)
		if (!Number.isSafeInteger(item.tamanho) || item.tamanho < 0) recusar(onde + ": tamanho inválido.");	// Tamanho que não é número: recusa
		const limpo = { id: conferirId(item.id, onde), planetaId: conferirId(item.planetaId, onde), pastaId: conferirIdOpcional(item.pastaId, onde), nome: conferirNome(item.nome, onde), tipo: item.tipo, tamanho: item.tamanho, criadoEm: conferirData(item.criadoEm), atualizadoEm: conferirData(item.atualizadoEm) };	// Cópia limpa
		if (medidaValida(item.largura) && medidaValida(item.altura)) {			// Imagem com medidas válidas
			limpo.largura = item.largura;										// Largura
			limpo.altura = item.altura;											// Altura
		}
		return limpo;															// Cópia limpa
	});
	return { exportadoEm: typeof bruto.exportadoEm === "string" ? bruto.exportadoEm : "", galaxias: galaxias, sistemas: sistemas, planetas: planetas, pastas: pastas, notas: notas, arquivos: arquivos };	// Conteúdo validado
}

// Função que diz se um arquivo é um .zip (pelos primeiros bytes, "PK")
async function ehZip(arquivo) {
	const inicio = new Uint8Array(await arquivo.slice(0, 4).arrayBuffer());		// Primeiros 4 bytes
	return inicio[0] === 0x50 && inicio[1] === 0x4B && (inicio[2] === 0x03 || inicio[2] === 0x05) && (inicio[3] === 0x04 || inicio[3] === 0x06);	// "PK\3\4" (com arquivos) ou "PK\5\6" (vazio)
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
	const tipos = [																// Os seis tipos, em ordem (cada tipo só depende dos que vêm antes: galáxia, sistema, anotação, pasta, nota e arquivo)
		{ chave: "galaxias", campos: ["nome"], pais: [] },						// Galáxias não têm pai
		{ chave: "sistemas", campos: ["nome", "galaxiaId"], pais: [{ campo: "galaxiaId", tipo: "galaxias" }] },	// Sistema precisa da galáxia
		{ chave: "planetas", campos: ["nome", "texto", "sistemaId"], pais: [{ campo: "sistemaId", tipo: "sistemas" }] },	// Anotação precisa do sistema
		{ chave: "pastas", campos: ["nome", "planetaId", "paiId"], pais: [{ campo: "planetaId", tipo: "planetas" }, { campo: "paiId", tipo: "pastas", opcional: true }] },	// Pasta precisa da anotação e, se estiver dentro de outra pasta, dessa pasta
		{ chave: "notas", campos: ["nome", "texto", "planetaId", "pastaId"], pais: [{ campo: "planetaId", tipo: "planetas" }, { campo: "pastaId", tipo: "pastas", opcional: true }] },	// Nota precisa da anotação e, se estiver dentro de uma pasta, dessa pasta
		{ chave: "arquivos", campos: ["nome", "planetaId", "pastaId"], pais: [{ campo: "planetaId", tipo: "planetas" }, { campo: "pastaId", tipo: "pastas", opcional: true }] }	// Arquivo, como a nota (o conteúdo nunca muda: só o nome e o lugar)
	];
	const plano = {};															// Resultado: uma entrada por tipo
	const idsExistentes = {};													// Ids que existirão depois da importação, por tipo (os do aparelho mais os novos)
	tipos.forEach(function (tipo) {											// Para cada tipo
		const doAparelho = new Map();											// Itens do aparelho, achados pelo id
		(dadosDoAparelho[tipo.chave] || []).forEach(function (item) { doAparelho.set(item.id, item); });	// Preenche o mapa
		idsExistentes[tipo.chave] = new Set(doAparelho.keys());					// Começa com os ids do aparelho
		plano[tipo.chave] = { novas: [], atualizadas: [], iguais: 0, semOrigem: 0, campos: tipo.campos };	// Resultado deste tipo
		backup[tipo.chave].forEach(function (item) {							// Para cada item do arquivo
			// Os pais (galáxia, sistema, anotação e pasta) precisam existir no aparelho ou entrar junto; só a pasta onde uma pasta, nota ou arquivo está pode faltar (então o item fica direto na anotação)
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
	plano.idsDeArquivosQueFicam = idsExistentes.arquivos;						// Arquivos que existirão depois da importação (para saber de quais o conteúdo precisa vir)
	return plano;																// Plano pronto
}

// Função que diz quais arquivos do backup precisam ter o conteúdo trazido: os que existirão depois da importação, mas cujo conteúdo não está neste aparelho
// Devolve { trazer: [fichas que o .zip tem], semConteudo: quantos faltam e o arquivo escolhido não tem }
async function calcularConteudos(plano, backup, zip) {
	let guardados = new Set();													// Ids dos conteúdos que já estão neste aparelho
	// O armazenamento de arquivos pode estar indisponível
	try {
		guardados = new Set(await listarIdsDosConteudos());						// Ids guardados (função do arquivos.js)
	} catch (erro) {
		guardados = new Set();													// Trata como vazio
	}
	const resultado = { trazer: [], semConteudo: 0 };							// Resultado
	backup.arquivos.forEach(function (ficha) {									// Para cada arquivo do backup
		if (!plano.idsDeArquivosQueFicam.has(ficha.id) || guardados.has(ficha.id)) return;	// Não vai existir aqui, ou o conteúdo já está aqui: nada a trazer
		if (zip && zip.indice.has(caminhoNoZip(ficha))) resultado.trazer.push(ficha);	// O .zip tem o conteúdo: vai ser trazido
		else resultado.semConteudo++;											// O arquivo escolhido não tem o conteúdo
	});
	return resultado;															// Pronto
}

// Função que diz se a importação tem alguma coisa a fazer (itens novos ou atualizados, ou conteúdo de arquivos a trazer)
function planoTemMudancas(plano, conteudos) {
	const itens = TIPOS_DO_BACKUP.some(function (chave) { return plano[chave].novas.length + plano[chave].atualizadas.length > 0; });	// Algum tipo com itens novos ou atualizados
	return itens || conteudos.trazer.length > 0;								// Ou algum conteúdo a trazer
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

// Função que traz do .zip o conteúdo dos arquivos pedidos, um por vez, conferindo cada um; devolve { trazidos, falhas, semEspaco }
async function trazerConteudos(zip, fichas) {
	const resultado = { trazidos: 0, falhas: 0, semEspaco: false };			// Contagens
	for (let i = 0; i < fichas.length; i++) {									// Para cada arquivo
		const ficha = fichas[i];												// A ficha
		escreverMensagem(mensagemImportar, "Trazendo os arquivos… " + (i + 1) + " de " + fichas.length, false);	// Progresso
		// Cada arquivo pode falhar sozinho (danificado, formato trocado, sem espaço)
		try {
			const bytes = await lerDoZip(zip.arquivo, zip.indice.get(caminhoNoZip(ficha)), ARQ_TAMANHO_MAXIMO);	// Lê e confere o CRC (função do zip.js)
			const blob = new Blob([bytes], { type: ficha.tipo });				// O conteúdo, com o formato da ficha
			if (await descobrirTipo(blob) !== ficha.tipo) {						// O conteúdo não é do formato que a ficha diz (arquivo adulterado)
				resultado.falhas++;												// Não entra
				continue;														// Próximo
			}
			await guardarConteudo(ficha.id, blob);								// Guarda (função do arquivos.js)
			ficha.tamanho = bytes.length;										// A ficha fica com o tamanho de verdade
			resultado.trazidos++;												// Conta
		} catch (erro) {
			resultado.falhas++;													// Conta
			if (erro && /espaço/.test(erro.message)) {							// Sem espaço: os próximos também não caberiam
				resultado.semEspaco = true;										// Anota
				resultado.falhas += fichas.length - i - 1;						// Os que faltavam também não entram
				break;															// Para
			}
		}
	}
	return resultado;															// Contagens
}

/* ---------- Importar: tela ---------- */
// Função que esconde e limpa a prévia
function limparPrevia() {
	backupPendente = null;														// Esquece o arquivo escolhido
	zipPendente = null;															// Esquece o .zip escolhido
	caixaPrevia.hidden = true;													// Esconde a caixa
	previaContagens.replaceChildren();											// Limpa as contagens
	previaAnotacoes.replaceChildren();											// Limpa a lista de anotações
	previaIgnorados.hidden = true;												// Esconde o aviso de ignorados
	previaConteudos.hidden = true;												// Esconde o aviso dos conteúdos
}

// Função que escreve uma linha de contagem na prévia (por exemplo, "Anotações: 3 novas, 1 atualizada"); "masculino" true usa "novo/atualizado" (sistemas e arquivos)
function escreverContagem(rotulo, parte, masculino) {
	const li = document.createElement("li");									// Item da lista
	const textos = [];															// Pedaços da frase
	if (parte.novas.length > 0) textos.push(masculino ? contar(parte.novas.length, "novo", "novos") : contar(parte.novas.length, "nova", "novas"));	// Quantos entram
	if (parte.atualizadas.length > 0) textos.push(masculino ? contar(parte.atualizadas.length, "atualizado", "atualizados") : contar(parte.atualizadas.length, "atualizada", "atualizadas"));	// Quantos mudam
	if (parte.iguais > 0) textos.push(contar(parte.iguais, "já igual", "já iguais"));	// Quantos já estão iguais
	li.textContent = rotulo + ": " + (textos.length > 0 ? textos.join(", ") : "nada");	// Frase da linha
	previaContagens.appendChild(li);											// Coloca na lista
}

// Função que mostra a prévia do que a importação fará
function mostrarPrevia(plano, conteudos, backup) {
	previaContagens.replaceChildren();											// Limpa as contagens antigas
	previaAnotacoes.replaceChildren();											// Limpa a lista antiga
	let quando = "";															// Frase com a data do backup
	if (!Number.isNaN(Date.parse(backup.exportadoEm))) quando = ", feito em " + new Date(backup.exportadoEm).toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });	// Data por extenso, se for válida
	previaArquivo.textContent = "Arquivo: " + nomeDoArquivoPendente + quando;	// Nome do arquivo e, se houver, a data

	escreverContagem("Galáxias", plano.galaxias);								// Linha das galáxias
	escreverContagem("Sistemas", plano.sistemas, true);							// Linha dos sistemas ("sistema" é masculino: "novo")
	escreverContagem("Anotações", plano.planetas);								// Linha das anotações
	escreverContagem("Pastas", plano.pastas);									// Linha das pastas
	escreverContagem("Notas", plano.notas);										// Linha das notas
	if (backup.arquivos.length > 0) escreverContagem("Arquivos", plano.arquivos, true);	// Linha dos arquivos (só se o backup tiver algum)

	// Itens que não podem entrar porque falta o lugar deles (a galáxia, o sistema, a anotação ou a pasta)
	const semOrigem = plano.sistemas.semOrigem + plano.planetas.semOrigem + plano.pastas.semOrigem + plano.notas.semOrigem + plano.arquivos.semOrigem;	// Total de itens sem origem
	previaIgnorados.hidden = semOrigem === 0;									// Só aparece se houver
	if (semOrigem > 0) previaIgnorados.textContent = contar(semOrigem, "item será ignorado", "itens serão ignorados") + ", porque o lugar " + (semOrigem === 1 ? "dele" : "deles") + " (galáxia, sistema, anotação ou pasta) não está no arquivo nem neste aparelho.";	// Texto do aviso

	// O conteúdo dos arquivos: o que vem do .zip e o que fica faltando
	const frases = [];															// Pedaços do aviso
	if (conteudos.trazer.length > 0) frases.push("O conteúdo de " + contar(conteudos.trazer.length, "arquivo", "arquivos") + " vem do .zip (" + formatarTamanho(somarTamanhos(conteudos.trazer)) + ").");	// O que vem
	const umSo = conteudos.semConteudo === 1;									// Um arquivo só (singular) ou vários (plural)
	const indisponiveis = umSo ? " aparecer como indisponível" : " aparecer como indisponíveis";	// Fim da frase, concordando com a quantidade
	if (conteudos.semConteudo > 0) frases.push(zipPendente ? contar(conteudos.semConteudo, "arquivo não tem", "arquivos não têm") + " o conteúdo neste .zip: " + (umSo ? "ele vai" : "eles vão") + indisponiveis + "." : "Este backup leve não traz o conteúdo dos arquivos: " + contar(conteudos.semConteudo, "arquivo vai", "arquivos vão") + indisponiveis + " até você importar um backup completo.");	// O que falta
	previaConteudos.hidden = frases.length === 0;								// Só aparece se houver o que dizer
	previaConteudos.textContent = frases.join(" ");								// Texto do aviso
	previaConteudos.classList.toggle("aviso", conteudos.semConteudo > 0);		// Destaca quando algo fica faltando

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
	botaoAplicarImportacao.hidden = !planoTemMudancas(plano, conteudos);		// Sem mudanças, não há o que aplicar
	botaoAplicarImportacao.disabled = false;									// Botão pronto para uso
	caixaPrevia.hidden = false;													// Mostra a caixa
	caixaPrevia.scrollIntoView({ block: "nearest" });							// Traz o resumo para a vista (no celular ele aparece embaixo da parte visível)
}

// Função que devolve o foco ao campo de arquivo depois que a caixa do resumo some (o botão que tinha o foco sumiu com ela) e deixa a mensagem à vista
function voltarAoCampoDeArquivo() {
	campoArquivo.focus({ preventScroll: true });								// Foco no "Escolher arquivo"
	mensagemImportar.scrollIntoView({ block: "nearest" });						// Mensagem à vista
}

// Função que lê o arquivo escolhido (.json ou .zip) e devolve o texto do .json; para um .zip, guarda também o índice em zipPendente; lança erro com a frase do problema
async function lerArquivoDeBackup(arquivo) {
	if (await ehZip(arquivo)) {													// Backup completo (.zip)
		if (arquivo.size > ZIP_LIMITE) recusar("O arquivo é grande demais (o máximo é 4 GB).");	// Grande demais
		const indice = await lerIndiceDoZip(arquivo);							// Índice do .zip (função do zip.js)
		const entrada = indice.get(NOME_DO_JSON_NO_ZIP);						// O .json dentro do .zip
		if (!entrada) recusar("Este .zip não é um backup do Universo de Anotações (falta o " + NOME_DO_JSON_NO_ZIP + ").");	// Sem o .json
		const bytes = await lerDoZip(arquivo, entrada, TAMANHO_MAXIMO_BACKUP);	// Lê o .json (função do zip.js)
		zipPendente = { arquivo: arquivo, indice: indice };						// Guarda o .zip para trazer os arquivos depois
		return new TextDecoder().decode(bytes);									// Texto do .json
	}
	if (arquivo.size > TAMANHO_MAXIMO_BACKUP) recusar("O arquivo é grande demais (o máximo é 20 MB).");	// .json grande demais
	return await arquivo.text();												// Texto do .json
}

// Função chamada quando o usuário escolhe um arquivo: lê, valida e mostra a prévia
async function aoEscolherArquivo() {
	const arquivo = campoArquivo.files[0];										// O arquivo escolhido (ou undefined)
	if (!arquivo) return;														// Nada escolhido: nada a fazer
	limparPrevia();																// Esquece qualquer escolha anterior
	campoArquivo.value = "";													// Permite escolher o mesmo arquivo de novo depois
	escreverMensagem(mensagemImportar, "Lendo o arquivo…", false);				// Progresso
	let backup;																	// Conteúdo validado
	// A leitura e a validação lançam erro com a mensagem do problema
	try {
		const texto = await lerArquivoDeBackup(arquivo);						// Lê o .json (sozinho ou de dentro do .zip)
		backup = validarBackup(texto);											// Confere o conteúdo
	} catch (erro) {
		zipPendente = null;														// Esquece o .zip
		escreverMensagem(mensagemImportar, erro.message || "Não foi possível ler o arquivo.", true);	// Mostra o problema
		return;																	// Para aqui
	}
	backupPendente = backup;													// Guarda o conteúdo para quando o usuário confirmar
	nomeDoArquivoPendente = arquivo.name;										// Guarda o nome do arquivo
	const plano = calcularImportacao(carregar(), backup);						// Compara com o que há neste aparelho
	const conteudos = await calcularConteudos(plano, backup, zipPendente);		// E o conteúdo dos arquivos
	mostrarPrevia(plano, conteudos, backup);									// Mostra o resumo
	// Mensagem conforme haja ou não o que importar
	if (planoTemMudancas(plano, conteudos)) escreverMensagem(mensagemImportar, "Arquivo lido. Confira o resumo e confirme para importar.", false);	// Há o que importar
	else escreverMensagem(mensagemImportar, "Nada novo: este arquivo não tem nada que este aparelho já não tenha.", false);	// Nada a fazer
}

// Função chamada quando o usuário confirma: traz o conteúdo dos arquivos (se for um .zip), aplica a importação e salva
async function aplicarImportacao() {
	if (!backupPendente) return;												// Sem arquivo escolhido: nada a fazer
	const backup = backupPendente;												// O conteúdo validado
	const zip = zipPendente;													// O .zip (ou null)
	botaoAplicarImportacao.disabled = true;										// Evita clique duplo
	botaoAplicarImportacao.textContent = "Importando…";							// O próprio botão mostra que está trabalhando
	botaoCancelarImportacao.disabled = true;									// Não dá para cancelar no meio
	// 1. Primeiro o conteúdo dos arquivos (assim nenhuma ficha nova fica sem conteúdo se tudo der certo)
	const conteudos = await calcularConteudos(calcularImportacao(carregar(), backup), backup, zip);	// O que trazer, com os dados de agora
	const trazidos = zip && conteudos.trazer.length > 0 ? await trazerConteudos(zip, conteudos.trazer) : { trazidos: 0, falhas: 0, semEspaco: false };	// Traz do .zip
	// 2. Depois as fichas e o resto (os dados podem ter mudado enquanto os arquivos vinham, por isso o plano é calculado de novo)
	const dados = carregar();													// Dados atuais
	const plano = calcularImportacao(dados, backup);							// Plano com os dados de agora
	aplicarPlano(dados, plano);													// Altera o objeto em memória
	numerarVagas(dados);														// Dá vaga às anotações que vieram sem ela ou com vaga repetida (função do dados.js)
	repararPastasENotas(dados);													// Acerta o lugar das pastas, notas e arquivos (juntar dois aparelhos pode formar um ciclo de pastas; função do dados.js)
	botaoCancelarImportacao.disabled = false;									// Libera o "Cancelar"
	botaoAplicarImportacao.textContent = "Aplicar importação";					// Devolve o texto do botão
	// O localStorage pode recusar a gravação (por exemplo, se estiver cheio); como é uma gravação só, nada fica pela metade (o conteúdo já trazido, sem ficha, é apagado pela faxina)
	try {
		salvar(dados);															// Grava tudo de uma vez (função do dados.js)
	} catch (erro) {
		botaoAplicarImportacao.disabled = false;								// Libera o botão para tentar de novo
		escreverMensagem(mensagemImportar, "Não foi possível salvar: o armazenamento do navegador pode estar cheio. Nada foi alterado.", true);	// Avisa
		return;																	// Para aqui
	}
	const resumo = [];															// Pedaços da mensagem final
	if (TIPOS_DO_BACKUP.some(function (chave) { return plano[chave].novas.length > 0; })) resumo.push(contar(plano.galaxias.novas.length, "galáxia nova", "galáxias novas") + ", " + contar(plano.sistemas.novas.length, "sistema novo", "sistemas novos") + ", " + contar(plano.planetas.novas.length, "anotação nova", "anotações novas") + ", " + contar(plano.pastas.novas.length, "pasta nova", "pastas novas") + ", " + contar(plano.notas.novas.length, "nota nova", "notas novas") + " e " + contar(plano.arquivos.novas.length, "arquivo novo", "arquivos novos"));	// O que entrou
	const atualizadas = TIPOS_DO_BACKUP.reduce(function (soma, chave) { return soma + plano[chave].atualizadas.length; }, 0);	// Quantos itens foram atualizados
	if (atualizadas > 0) resumo.push(contar(atualizadas, "item atualizado", "itens atualizados"));	// O que foi atualizado
	if (trazidos.trazidos > 0) resumo.push("conteúdo de " + contar(trazidos.trazidos, "arquivo trazido", "arquivos trazidos"));	// Conteúdos trazidos
	limparPrevia();																// Esconde a prévia
	mostrarResumoLocal();														// Atualiza as contagens deste aparelho
	mostrarEspaco();															// E o espaço usado
	const um = trazidos.falhas === 1;											// Um arquivo só (singular) ou vários (plural)
	const problema = trazidos.falhas > 0 ? " " + contar(trazidos.falhas, "arquivo não pôde ser trazido", "arquivos não puderam ser trazidos") + (trazidos.semEspaco ? " por falta de espaço neste aparelho." : (um ? " (danificado ou em outro formato)." : " (danificados ou em outro formato).")) : "";	// O que deu errado com os arquivos
	escreverMensagem(mensagemImportar, "Importação concluída: " + (resumo.length > 0 ? resumo.join("; ") : "nada mudou") + "." + problema, trazidos.falhas > 0);	// Mensagem final
	voltarAoCampoDeArquivo();													// Foco e mensagem
	pedirProtecaoDosDados();													// Agora há mais coisa guardada: pede ao navegador para não apagar (função do arquivos.js; não espera)
}

campoArquivo.addEventListener("change", aoEscolherArquivo);						// Escolha de arquivo
botaoAplicarImportacao.addEventListener("click", aplicarImportacao);			// Clique em "Aplicar importação"
botaoCancelarImportacao.addEventListener("click", function () {					// Clique em "Cancelar"
	limparPrevia();																// Esquece o arquivo
	escreverMensagem(mensagemImportar, "Importação cancelada. Nada foi alterado.", false);	// Avisa
	voltarAoCampoDeArquivo();													// Foco e mensagem
});

/* ---------- Espaço e proteção ---------- */
// Função que mostra quantos arquivos estão anexados, quanto o navegador usa e se os dados estão protegidos contra a limpeza automática
async function mostrarEspaco() {
	const dados = carregar();													// Tudo o que está salvo
	espacoArquivos.textContent = dados.arquivos.length === 0 ? "Nenhum arquivo anexado neste aparelho." : contar(dados.arquivos.length, "arquivo anexado", "arquivos anexados") + ", somando " + formatarTamanho(somarTamanhos(dados.arquivos)) + ".";	// Arquivos e tamanho
	const estimativa = await estimarEspaco();									// Quanto o navegador usa e pode usar (função do arquivos.js)
	espacoNavegador.hidden = !(estimativa && estimativa.cota > 0);				// Só aparece se o navegador informa
	if (estimativa && estimativa.cota > 0) espacoNavegador.textContent = "O navegador está usando " + formatarTamanho(estimativa.usado) + " para este site, de cerca de " + formatarTamanho(estimativa.cota) + " disponíveis.";	// Uso e cota
	const protegido = await protecaoDosDados();									// Protegidos? (função do arquivos.js)
	botaoProtecao.hidden = protegido !== false;									// O botão só aparece com a proteção desligada
	if (protegido === null) espacoProtecao.textContent = "Este navegador não informa se protege os dados contra a limpeza automática.";	// Não informa
	else if (protegido) espacoProtecao.textContent = "Proteção contra limpeza automática: ligada. O navegador não apaga estes dados sozinho quando faltar espaço.";	// Ligada
	else espacoProtecao.textContent = "Proteção contra limpeza automática: desligada. Se o aparelho ficar sem espaço, o navegador pode apagar estes dados.";	// Desligada
}

// Botão "Pedir proteção ao navegador"
botaoProtecao.addEventListener("click", async function () {						// Evento de clique
	const resposta = await pedirProtecaoDosDados();								// Pede (função do arquivos.js; alguns navegadores perguntam ao usuário)
	if (resposta === false) escreverMensagem(mensagemProtecao, "O navegador recusou por enquanto. Ele costuma aceitar quando o site é usado com frequência, está nos favoritos ou foi instalado na tela inicial.", true);	// Recusou
	else escreverMensagem(mensagemProtecao, "", false);							// Aceitou (ou não informa): sem mensagem
	mostrarEspaco();															// Atualiza a frase
});

// Caixinha "Reduzir as fotos ao anexar": guarda a escolha
caixaReduzirFotos.addEventListener("change", function () {						// Evento de marcar ou desmarcar
	definirReduzirFotos(caixaReduzirFotos.checked);								// Guarda (função do arquivos.js)
});

/* ---------- Início ---------- */
mostrarResumoLocal();															// Mostra as contagens assim que a página abre
caixaReduzirFotos.checked = reduzirFotosLigado();								// A caixinha mostra a escolha guardada (função do arquivos.js)
avisoIphone.hidden = !(EH_IPHONE && !ABERTO_COMO_APP);							// O aviso dos 7 dias só aparece no Safari do iPhone e do iPad
notaAppInstalado.hidden = !EH_IPHONE;											// A nota do app instalado aparece no iPhone e no iPad (no Safari e no app)
if (ABERTO_COMO_APP) notaAppInstalado.textContent = "Este app instalado guarda os dados separados dos do Safari. Para trazer as anotações que ficaram no Safari, faça lá um backup completo (.zip) e importe o arquivo aqui.";	// Dentro do app, a nota explica o caminho inverso: do Safari para cá
mostrarEspaco();																// Espaço e proteção
fazerFaxinaDosArquivos();														// Apaga o conteúdo que ficou sem ficha (função do arquivos.js; não espera)
