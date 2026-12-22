/* Liga o service worker (sw.js), que guarda o app neste aparelho para ele abrir mesmo sem internet (no navegador e no app instalado na Tela de Início) */

/* ---------- Constantes ---------- */
const CHAVE_OFFLINE_LOCAL = "anotaverso-offline-local";						// Gaveta do localStorage que liga o service worker também no computador de desenvolvimento ("1": ligado)
const PREFIXO_DO_CACHE_DO_APP = "anotaverso-app-";							// Começo do nome das gavetas do sw.js no Cache Storage

/* ---------- Funções ---------- */
// Função que diz se a página está aberta no próprio computador (localhost), durante o desenvolvimento
function abertoNoComputadorLocal() {
	return location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.hostname === "[::1]";	// Endereços do próprio computador
}

// Função que diz se o service worker deve funcionar aqui: sempre no site publicado; no computador local, só se for ligado à mão
// (ligado no computador, uma edição só apareceria na segunda vez que a página abrisse; para testar, rode no console: localStorage.setItem("anotaverso-offline-local", "1"))
function offlineLigadoAqui() {
	if (!abertoNoComputadorLocal()) return true;								// Site publicado: sempre ligado
	// O localStorage pode estar bloqueado
	try {
		return localStorage.getItem(CHAVE_OFFLINE_LOCAL) === "1";				// Ligado à mão?
	} catch (erro) {
		return false;															// Sem como saber: desligado
	}
}

// Função que desliga o service worker deste app e joga fora as cópias que ele guardou (no computador local, para as edições aparecerem na hora)
async function desligarOffline() {
	const pastaDoApp = new URL("./", location.href).href;						// Pasta do app (a mesma do sw.js)
	const registros = await navigator.serviceWorker.getRegistrations();		// Service workers deste endereço
	await Promise.all(registros.filter(function (registro) { return registro.scope === pastaDoApp; }).map(function (registro) { return registro.unregister(); }));	// Desliga só o deste app
	const nomes = await caches.keys();											// Gavetas do Cache Storage
	await Promise.all(nomes.filter(function (nome) { return nome.startsWith(PREFIXO_DO_CACHE_DO_APP); }).map(function (nome) { return caches.delete(nome); }));	// Joga fora as do app
}

/* ---------- Início ---------- */
// Depois que a página terminou de carregar (para não disputar a internet com ela), liga o service worker ou, no computador local, o desliga
if ("serviceWorker" in navigator) {											// Navegador com service worker (só em HTTPS ou no localhost)
	window.addEventListener("load", function () {								// Página carregada
		if (offlineLigadoAqui()) navigator.serviceWorker.register("sw.js").catch(function () {});	// Liga (se falhar, o app funciona como antes, só sem abrir offline)
		else desligarOffline().catch(function () {});							// Desliga
	});
}
