/* Service worker: guarda o app (páginas, estilos, scripts e ícones) neste aparelho para ele abrir mesmo sem internet
   As anotações e os arquivos anexados já ficam no aparelho (localStorage e IndexedDB); aqui fica guardado só o "programa"
   Como funciona:
   - Ao instalar, baixa e guarda todos os arquivos da lista ARQUIVOS_DO_APP
   - Cada pedido é respondido com a cópia guardada (abre na hora, com ou sem internet); o que não está guardado vem da internet e passa a ser guardado
   - Alguns segundos depois de abrir uma página, confere na internet se os arquivos mudaram e troca todos de uma vez: a versão nova aparece na próxima vez que o app abrir
   IMPORTANTE: ao criar um arquivo novo no app (uma página, um .css, um .js), acrescente-o em ARQUIVOS_DO_APP */

/* ---------- Constantes ---------- */
const PREFIXO_DO_CACHE = "anotaverso-app-";										// Começo do nome das gavetas deste app no Cache Storage (no github.io o endereço é dividido com os outros projetos)
const CACHE_DO_APP = PREFIXO_DO_CACHE + "v4";									// Gaveta com os arquivos do app (trocar o número joga fora todas as cópias e baixa tudo de novo)
const PASTA_DO_APP = new URL("./", self.location.href).pathname;				// Pasta onde o app está (no GitHub Pages, "/nome-do-repositorio/")
const ESPERA_PARA_ATUALIZAR = 3000;												// Espera, depois de abrir uma página, antes de procurar a versão nova (a página termina de carregar com os arquivos que já tinha)
const INTERVALO_ENTRE_ATUALIZACOES = 60 * 1000;									// Depois de uma procura que deu certo, a próxima só depois de 1 minuto (navegar entre as telas não repete a procura a cada clique)
const ARQUIVOS_DO_APP = [														// Tudo o que o app precisa para abrir sem internet (caminhos a partir da pasta do sw.js)
	"./",																		// A pasta (no GitHub Pages, abre o index.html)
	"index.html",																// Universo, galáxias e sistemas
	"anotacao.html",															// Anotação
	"cadastro.html",															// Endereço antigo do Cadastro: só leva ao Universo
	"backup.html",																// Backup
	"galaxia.html",																// Página antiga (leva para o index.html)
	"manifest.webmanifest",														// Dados do app instalado
	"favicon.svg",																// Ícone da aba
	"icones/apple-touch-icon.png",												// Ícone do iPhone e do iPad
	"icones/icone-192.png",														// Ícone pequeno
	"icones/icone-512.png",														// Ícone grande
	"icones/icone-maskable-512.png",											// Ícone do Android (recortável)
	"css/base.css",																// Base visual: cores, barra do topo e menu
	"css/app.css",																// Estilos do Universo
	"css/anotacao.css",															// Estilos da anotação
	"css/arvore.css",															// Pastas e notas da anotação (painel e barra lateral)
	"css/anexos.css",															// Imagens e PDFs anexados
	"css/backup.css",															// Página de backup
	"js/offline.js",															// Liga este service worker
	"js/dados.js",																// Dados (todas as páginas)
	"js/util.js",																// Funções comuns
	"js/ceu.js",																// Céu estrelado
	"js/fundo-cadastro.js",														// Fundo das páginas internas
	"js/markdown.js",															// Anotação formatada
	"js/arquivos.js",															// Arquivos anexados
	"js/anexos.js",																// Anexos na anotação
	"js/arvore.js",																// Barra lateral
	"js/anotacao.js",															// Página da anotação
	"js/zip.js",																// Backup completo
	"js/backup.js",																// Página de backup
	"js/cartoes.js",															// Universo: cartões
	"js/desfazer.js",															// Aviso "Desfazer" depois de apagar
	"js/lista.js",																// Lista em níveis e a escolha entre Lista e Mapa
	"js/espiral.js",															// Universo: galáxias espirais
	"js/galaxia-grande.js",														// Universo: galáxia grande
	"js/universo.js",															// Universo
	"js/fundo-universo.js",														// Universo: fundo
	"js/fundo.js",																// Fundo
	"js/sistemas.js",															// Galáxia: sistemas
	"js/cartoes-galaxia.js",													// Galáxia: cartões
	"js/planetas.js",															// Sistema: planetas
	"js/estrela.js",															// Sistema: estrela
	"js/sistema.js",															// Sistema
	"js/galaxia.js",															// Galáxia
	"js/nevoa.js",																// Névoa
	"js/transicao.js",															// Transição entre as telas
	"js/giro-galaxias.js",														// Giro das galáxias
	"js/navegacao.js",															// Navegação entre as telas
	"js/edicao.js"																// Criar, renomear e apagar no próprio lugar
];

/* ---------- Estado ---------- */
let ultimaAtualizacao = 0;														// Quando foi a última procura que deu certo (só na memória: quando o navegador desliga o service worker, volta a 0)
let atualizacaoEmAndamento = null;												// Procura em andamento (para não começar duas ao mesmo tempo)

/* ---------- Endereços e respostas ---------- */
// Função que devolve o endereço completo de um arquivo do app
function enderecoDoApp(caminho) {
	return new URL(caminho, self.location.href).href;							// Endereço a partir da pasta do sw.js
}

// Função que devolve a chave com que um pedido é guardado: o endereço sem o "?..." (anotacao.html?planeta=1 e anotacao.html?planeta=2 são a mesma página)
function chaveDoPedido(url) {
	return url.origin + url.pathname;											// Endereço sem a busca e sem o "#..."
}

// Função que diz se uma resposta pode ser guardada: completa, do próprio site e sem redirecionamento (uma rede de hotel ou de aeroporto, por exemplo, responde com a própria página de login)
function podeGuardar(resposta) {
	return resposta.status === 200 && resposta.type === "basic" && !resposta.redirected;	// Só respostas certas
}

// Função que lê a resposta inteira para a memória e devolve uma cópia pronta para guardar (assim todos os arquivos são trocados juntos, sem esperar a internet)
async function lerResposta(resposta) {
	const corpo = await resposta.blob();										// Conteúdo inteiro
	return new Response(corpo, { status: resposta.status, statusText: resposta.statusText, headers: resposta.headers });	// Cópia com o mesmo cabeçalho
}

/* ---------- Atualizar ---------- */
// Função que baixa de novo todos os arquivos do app (os da lista e os que já foram guardados) e só troca as cópias quando todos chegaram
// Se a internet falhar no meio, nada é trocado (o app continua inteiro na versão anterior); arquivos que não existem mais no site (404) são jogados fora
async function atualizarArquivos() {
	const gaveta = await caches.open(CACHE_DO_APP);								// A gaveta do app
	const guardados = (await gaveta.keys()).map(function (pedido) { return pedido.url; });	// Endereços já guardados
	const enderecos = Array.from(new Set(ARQUIVOS_DO_APP.map(enderecoDoApp).concat(guardados)));	// Lista sem repetidos
	const novos = await Promise.all(enderecos.map(async function (endereco) {	// Baixa todos ao mesmo tempo
		const resposta = await fetch(endereco, { cache: "no-cache" });			// Pergunta ao site se mudou (se não mudou, o navegador usa a cópia que já tem, sem baixar de novo)
		if (resposta.status === 404) return { endereco: endereco, resposta: null };	// Não existe mais: vai ser jogado fora
		if (!podeGuardar(resposta)) throw new Error("Resposta inesperada: " + endereco);	// Algo estranho: não troca nada
		return { endereco: endereco, resposta: await lerResposta(resposta) };	// Arquivo novo, inteiro na memória
	}));
	await Promise.all(novos.map(function (novo) {								// Todos chegaram: troca as cópias
		return novo.resposta ? gaveta.put(novo.endereco, novo.resposta) : gaveta.delete(novo.endereco);	// Guarda (ou joga fora o que sumiu)
	}));
	ultimaAtualizacao = Date.now();												// Anota quando deu certo
}

// Função que procura a versão nova alguns segundos depois de uma página abrir (no máximo uma procura por vez e uma por minuto); nunca falha
function atualizarDepois() {
	if (atualizacaoEmAndamento) return atualizacaoEmAndamento;					// Já procurando: espera a mesma
	if (Date.now() - ultimaAtualizacao < INTERVALO_ENTRE_ATUALIZACOES) return Promise.resolve();	// Procurou há pouco: não repete
	atualizacaoEmAndamento = new Promise(function (resolver) { setTimeout(resolver, ESPERA_PARA_ATUALIZAR); })	// Espera a página terminar de carregar
		.then(atualizarArquivos)												// Procura
		.catch(function () {})													// Sem internet: tenta de novo na próxima página aberta
		.then(function () { atualizacaoEmAndamento = null; });					// Terminou
	return atualizacaoEmAndamento;												// O navegador mantém o service worker ligado até terminar
}

/* ---------- Responder aos pedidos ---------- */
// Função que responde a um pedido do app: a cópia guardada; se não houver, a internet (e guarda para a próxima vez); sem internet, uma página que não estava guardada abre o Universo
async function responder(evento, url) {
	const gaveta = await caches.open(CACHE_DO_APP);								// A gaveta do app
	const guardada = await gaveta.match(chaveDoPedido(url));					// A cópia guardada (ou undefined)
	if (guardada) return guardada;												// Tem: responde na hora
	// A internet pode falhar
	try {
		const resposta = await fetch(evento.request);							// Pede ao site
		if (podeGuardar(resposta)) evento.waitUntil(gaveta.put(chaveDoPedido(url), resposta.clone()));	// Guarda uma cópia para a próxima vez
		return resposta;														// Entrega a resposta
	} catch (erro) {
		if (evento.request.mode === "navigate") {								// Uma página, sem internet
			const inicio = await gaveta.match(enderecoDoApp("index.html"));		// O Universo
			if (inicio) return inicio;											// Abre o Universo em vez da página de erro do navegador
		}
		throw erro;																// Sem cópia e sem internet: erro de rede, como sem o service worker
	}
}

/* ---------- Eventos ---------- */
// Instalação: guarda todos os arquivos do app e já assume o controle (sem esperar fechar as abas abertas)
self.addEventListener("install", function (evento) {							// Evento de instalação
	evento.waitUntil(atualizarArquivos().then(function () { return self.skipWaiting(); }));	// Baixa tudo e assume
});

// Ativação: joga fora as gavetas de versões antigas deste app e passa a cuidar das páginas já abertas
self.addEventListener("activate", function (evento) {							// Evento de ativação
	evento.waitUntil(caches.keys().then(function (nomes) {						// Gavetas existentes
		return Promise.all(nomes.filter(function (nome) { return nome.startsWith(PREFIXO_DO_CACHE) && nome !== CACHE_DO_APP; }).map(function (nome) { return caches.delete(nome); }));	// Apaga as antigas deste app (as dos outros projetos ficam)
	}).then(function () { return self.clients.claim(); }));						// Passa a cuidar das páginas abertas
});

// Pedidos: responde aos arquivos do app; os outros (de outros sites, de outras pastas do mesmo site ou que não são leitura) seguem direto para a internet
self.addEventListener("fetch", function (evento) {								// Evento de pedido
	const pedido = evento.request;												// O pedido
	if (pedido.method !== "GET") return;										// Só leituras
	const url = new URL(pedido.url);											// O endereço
	if (url.origin !== self.location.origin || !url.pathname.startsWith(PASTA_DO_APP)) return;	// Fora do app: não mexe
	evento.respondWith(responder(evento, url));									// Responde
	if (pedido.mode === "navigate") evento.waitUntil(atualizarDepois());		// Abriu uma página: procura a versão nova depois
});
