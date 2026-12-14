/* Controla qual tela está à mostra (Universo, Galáxia ou Sistema), o histórico do navegador (botão voltar) e o zoom entre as telas (usa galaxia.js, sistema.js, giro-galaxias.js, nevoa.js e transicao.js) */

/* ---------- Elementos e constantes ---------- */
const palcoDasCenas = document.querySelector("#palco");				// Palco 16:10 (serve para descobrir onde o mapa está na janela)
const cenaUniverso = document.querySelector("#cena-universo");		// Tela do Universo (SVG com as galáxias)
const cenaGalaxia = document.querySelector("#cena-galaxia");		// Tela da Galáxia (galáxia grande e sistemas)
const textosUniverso = document.querySelector("#textos-universo");	// Título e aviso do Universo
const textosGalaxia = document.querySelector("#textos-galaxia");	// Título e aviso da Galáxia
const textosSistema = document.querySelector("#textos-sistema");	// Título e aviso do Sistema
const linkVoltar = document.querySelector("#link-voltar");			// Botão que sobe um nível ("← Universo" ou "← Galáxia")
const botaoAnimacoes = document.querySelector("#botao-animacoes");	// Botão que liga e desliga as animações
const barraDoTopo = document.querySelector("#acoes");				// Grupo de botões do topo (serve para medir onde ele termina)
const celularEmPe = window.matchMedia("(max-width: 600px) and (orientation: portrait) and (pointer: coarse)");	// Verdadeiro em celular em pé (toque), onde o palco é maior que a tela e o body rola de lado (a mesma condição do app.css)
const TITULO_UNIVERSO = "Universo de Anotações";					// Título da aba do navegador quando o Universo está à mostra
const CHAVE_ANIMACOES = "anotaverso-zoom";							// Nome sob o qual a escolha fica guardada no navegador (o nome antigo foi mantido para não perder a escolha já feita)
const ATRASO_PREPARO = 400;											// Quanto tempo (ms) o mouse precisa ficar sobre uma galáxia ou um sistema para a tela dele ser preparada antes do clique
const NIVEIS = ["universo", "galaxia", "sistema"];					// As telas, do nível mais alto ao mais baixo (o zoom só liga telas vizinhas nesta lista)

/* ---------- Estado ---------- */
let cenaAtual = "universo";											// Tela à mostra agora: "universo", "galaxia" ou "sistema"
let transicaoAtual = null;											// Zoom em andamento (null quando não há nenhum)
let animacoesLigadas = lerAnimacoesSalvas();						// Se as animações (zoom e órbitas) estão ligadas (escolha guardada ou, na primeira vez, a preferência do sistema)
let esperaPreparo = null;											// Relógio que espera o mouse parar sobre uma galáxia ou um sistema

/* ---------- Botão de animações ---------- */
// Função que descobre se as animações devem começar ligadas: usa a escolha guardada e, se não houver, liga só para quem não pediu "menos animação" ao sistema
function lerAnimacoesSalvas() {
	try {	// O armazenamento do navegador pode estar bloqueado, por isso o try
		const guardado = localStorage.getItem(CHAVE_ANIMACOES);			// Lê a escolha guardada ("1", "0" ou null)
		if (guardado === "1") return true;							// Escolheu ligar
		if (guardado === "0") return false;							// Escolheu desligar
	} catch (erro) {
		// Sem armazenamento: segue para a preferência do sistema
	}
	return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;	// Sem escolha guardada: liga, a menos que o sistema peça menos animação
}

// Função que guarda a escolha das animações no navegador
function salvarAnimacoes(ligadas) {
	try {	// O armazenamento do navegador pode estar bloqueado, por isso o try
		localStorage.setItem(CHAVE_ANIMACOES, ligadas ? "1" : "0");	// Guarda "1" para ligadas e "0" para desligadas
	} catch (erro) {
		// Sem armazenamento: a escolha vale só até fechar a página
	}
}

// Função que atualiza o texto e o estado do botão de animações
function atualizarBotaoAnimacoes() {
	document.body.classList.toggle("sem-animacoes", !animacoesLigadas);	// O CSS usa esta classe para tirar o fade de entrada e as transições dos cartões quando as animações estão desligadas
	botaoAnimacoes.textContent = animacoesLigadas ? "Animações: ligadas" : "Animações: desligadas";	// Texto do botão
	botaoAnimacoes.setAttribute("aria-pressed", animacoesLigadas ? "true" : "false");				// Avisa os leitores de tela se o botão está ativo
}

/* ---------- Consultas ---------- */
// Função que lê da URL a galáxia (?galaxia=...) e o sistema (&sistema=...) pedidos; cada um é null se não houver
function lerUrl() {
	const parametros = new URLSearchParams(location.search);		// Parâmetros da URL
	return { galaxia: parametros.get("galaxia"), sistema: parametros.get("sistema") };	// Os dois ids (ou null)
}

// Função que monta a URL de uma tela: só o caminho para o Universo, com ?galaxia=... para a galáxia e com &sistema=... também para o sistema
function montarUrl(galaxiaId, sistemaId) {
	if (!galaxiaId) return location.pathname;						// Universo: sem parâmetros
	let url = location.pathname + "?galaxia=" + encodeURIComponent(galaxiaId);	// Galáxia
	if (sistemaId) url += "&sistema=" + encodeURIComponent(sistemaId);	// Sistema (só faz sentido junto com a galáxia)
	return url;														// URL pronta
}

// Função que acha a galáxia salva com o id recebido; devolve null se não existir
function galaxiaPorId(id) {
	return listarGalaxias().find(g => g.id === id) || null;			// A galáxia do id ou null
}

// Função que acha o sistema com o id recebido dentro da galáxia recebida; devolve null se não existir ou se for de outra galáxia
function sistemaPorId(galaxiaId, id) {
	return listarSistemas(galaxiaId).find(s => s.id === id) || null;	// O sistema do id ou null
}

// Função que diz onde a galáxia está no Universo (ponto do mapa); devolve null se ela ficou sem posição
function pontoDaGalaxia(id) {
	const indice = listarGalaxias().findIndex(g => g.id === id);	// Posição da galáxia na lista (a i-ésima galáxia usa o i-ésimo ponto)
	return POSICOES_UNIVERSO[indice] || null;						// Ponto reservado (ou null se o índice for -1 ou passar da lista)
}

// Função que diz onde o sistema está no mapa da galáxia (ponto do mapa); devolve null se ele ficou sem posição
function pontoDoSistema(galaxiaId, id) {
	const indice = listarSistemas(galaxiaId).findIndex(s => s.id === id);	// Posição do sistema na lista (o i-ésimo sistema usa o i-ésimo ponto dos braços)
	const p = parametrosDaGalaxia(galaxiaId);						// "Jeito" da galáxia
	const ponto = posicoesDosSistemas(p, geometriaDaGalaxia(p))[indice];	// Ponto reservado nos braços, sem giro (ou undefined se o índice for -1 ou passar da lista)
	return ponto ? girarPontoDaGalaxia(galaxiaId, ponto) : null;		// Com o giro de agora (função do giro-galaxias.js), ou null se não há ponto
}

/* ---------- Troca de tela ---------- */
// Função que deixa o botão de subir de nível com o texto e o destino certos para a tela recebida (some no Universo)
function atualizarBotaoVoltar(destino) {
	linkVoltar.hidden = destino === "universo";						// No Universo não há para onde subir
	if (destino === "galaxia") {
		linkVoltar.textContent = "← Universo";						// Da galáxia sobe para o Universo
		linkVoltar.setAttribute("href", montarUrl(null, null));		// Destino real do link (vale se abrir em nova aba)
	}
	if (destino === "sistema") {
		linkVoltar.textContent = "← Galáxia";						// Do sistema sobe para a galáxia
		linkVoltar.setAttribute("href", montarUrl(galaxiaMostrada.id, null));	// Destino real do link (vale se abrir em nova aba)
	}
}

// Função que deixa a tela pedida à mostra, sem animação (é também o estado final de cada zoom)
function aplicarCena(destino) {
	cenaAtual = destino;											// Anota a tela à mostra
	document.body.dataset.cena = destino;							// Também no <body>, para o CSS ou testes poderem usar
	cenaUniverso.hidden = destino !== "universo";					// Universo: aparece só se o destino é o Universo
	cenaGalaxia.hidden = destino !== "galaxia";						// Galáxia: aparece só se o destino é a galáxia
	cenaSistema.hidden = destino !== "sistema";						// Sistema: aparece só se o destino é o sistema
	textosUniverso.hidden = destino !== "universo";					// Título e aviso do Universo
	textosGalaxia.hidden = destino !== "galaxia";					// Título e aviso da galáxia
	textosSistema.hidden = destino !== "sistema";					// Título e aviso do sistema
	canvasUniverso.hidden = destino !== "universo";					// Fundo do Universo (variável do fundo-universo.js)
	canvasEstrelas.hidden = destino !== "galaxia";					// Estrelas da galáxia (variável do fundo.js)
	canvasFundoSistema.hidden = destino !== "sistema";				// Estrelas do sistema (variável do fundo.js)
	canvasNevoa.hidden = true;										// A poeira do zoom só existe durante o zoom
	canvasPoeira.hidden = true;										// Os grãozinhos também
	atualizarBotaoVoltar(destino);									// Botão de subir de nível
	// Título da aba do navegador: o nome do que está à mostra
	if (destino === "universo") document.title = TITULO_UNIVERSO;	// Universo
	if (destino === "galaxia") document.title = galaxiaMostrada.nome;	// Galáxia
	if (destino === "sistema") document.title = sistemaMostrado.nome + " — " + galaxiaMostrada.nome;	// Sistema
	controlarOrbitas();												// Liga o giro dos planetas só se o sistema está à mostra (função do sistema.js)
	controlarGiroDasGalaxias();											// Liga o giro das galáxias só se o Universo ou a galáxia está à mostra (função do giro-galaxias.js)
}

// Função que termina na hora o zoom em andamento (se houver), deixando a tela de destino à mostra
function encerrarTransicao() {
	if (!transicaoAtual) return;									// Sem zoom em andamento, não há o que encerrar
	transicaoAtual.concluir();										// Pula para o fim do zoom
}

// Função que descreve o zoom entre duas telas vizinhas: quais camadas participam, onde a miniatura está na tela de fora, onde fica o centro na tela de dentro e quanto cresce
// Devolve null se não houver zoom possível (telas distantes, ponto desconhecido ou galáxia diferente); a troca então é feita na hora
// "galaxiaAntes" é a galáxia que a tela da galáxia mostrava antes desta troca
function descreverZoom(origem, destino, galaxiaAntes) {
	const a = NIVEIS.indexOf(origem);								// Nível da tela de onde saímos
	const b = NIVEIS.indexOf(destino);								// Nível da tela para onde vamos
	if (Math.abs(a - b) !== 1) return null;							// Só há zoom entre telas vizinhas (Universo-Galáxia ou Galáxia-Sistema)

	// Zoom entre o Universo e a galáxia
	if (Math.min(a, b) === 0) {
		const p = parametrosDaGalaxia(galaxiaMostrada.id);			// "Jeito" da galáxia
		const geo = geometriaDaGalaxia(p);							// Tamanho e centro da galáxia grande
		const ponto = pontoDaGalaxia(galaxiaMostrada.id);			// Onde a miniatura está no Universo
		if (!ponto) return null;									// Galáxia sem posição: sem zoom
		return {													// Camadas e números do zoom Universo-Galáxia
			fora: cenaUniverso, dentro: cenaGalaxia,				// Telas
			textosFora: textosUniverso, textosDentro: textosGalaxia,	// Títulos e avisos
			fundoFora: canvasUniverso, fundoDentro: canvasEstrelas,	// Fundos da janela
			ponto: ponto,											// Onde a miniatura está na tela de fora
			centro: { x: geo.cx, y: geo.cy },						// Onde fica o centro da galáxia grande
			escala: geo.raio / (RAIO_GALAXIA * p.tamanho)			// Quantas vezes a galáxia cresce da miniatura até a versão grande
		};
	}

	// Zoom entre a galáxia e o sistema: precisa ser a mesma galáxia dos dois lados
	if (!galaxiaAntes || galaxiaAntes.id !== galaxiaMostrada.id) return null;	// A galáxia mudou nesta troca: sem zoom
	if (!sistemaMostrado || sistemaMostrado.galaxiaId !== galaxiaMostrada.id) return null;	// O sistema não é desta galáxia: sem zoom
	const ponto = pontoDoSistema(galaxiaMostrada.id, sistemaMostrado.id);	// Onde a miniatura do sistema está no mapa da galáxia
	if (!ponto) return null;										// Sistema sem posição: sem zoom
	return {														// Camadas e números do zoom Galáxia-Sistema
		fora: cenaGalaxia, dentro: cenaSistema,						// Telas
		textosFora: textosGalaxia, textosDentro: textosSistema,		// Títulos e avisos
		fundoFora: canvasEstrelas, fundoDentro: canvasFundoSistema,	// Fundos da janela
		ponto: ponto,												// Onde a miniatura está na tela de fora
		centro: CENTRO_SISTEMA,										// Onde fica o centro do sistema grande (constante do sistema.js)
		escala: ESCALA_SISTEMA / ESCALA_MINIATURA					// Quantas vezes o sistema cresce da miniatura até a versão grande: o sistema.js dá a escala em relação ao desenho base e a miniatura já aparece ampliada por ESCALA_MINIATURA (sistemas.js)
	};
}

// Função que faz o zoom entre as telas descritas por "zoom" (resultado do descreverZoom); "destino" é a tela que fica à mostra no fim
function iniciarZoom(destino, zoom) {
	const entrando = NIVEIS.indexOf(destino) > NIVEIS.indexOf(cenaAtual);	// Verdadeiro se o destino é um nível mais baixo (zoom para dentro)
	const quadros = calcularQuadros(zoom.escala, zoom.ponto, zoom.centro, entrando);	// Quadros-chave de todas as camadas (função do transicao.js)

	// Ponto de onde o fundo e a névoa crescem: o mesmo "foco" do zoom do mapa, só que em pixels da janela
	const caixa = palcoDasCenas.getBoundingClientRect();			// Onde o palco está na janela
	const pixelPorUnidade = caixa.width / LARGURA_MAPA;				// Quantos pixels vale cada unidade do mapa
	const focoX = (zoom.escala * zoom.ponto.x - zoom.centro.x) / (zoom.escala - 1);	// Foco do zoom no mapa, na horizontal (ponto que não se mexe durante o zoom)
	const focoY = (zoom.escala * zoom.ponto.y - zoom.centro.y) / (zoom.escala - 1);	// Foco do zoom no mapa, na vertical
	const focoPxX = caixa.left + focoX * pixelPorUnidade;			// Foco em pixels da janela, na horizontal
	const focoPxY = caixa.top + focoY * pixelPorUnidade;			// Foco em pixels da janela, na vertical
	const origem = `${focoPxX.toFixed(1)}px ${focoPxY.toFixed(1)}px`;	// Foco no formato do CSS
	prepararNevoa(focoPxX, focoPxY);								// Desenha a poeira do zoom com o foco no lugar certo (função do nevoa.js)
	const canvasDoZoom = [zoom.fundoFora, zoom.fundoDentro, canvasNevoa, canvasPoeira];	// Os fundos e a poeira, que crescem a partir do foco
	canvasDoZoom.forEach(function (canvas) { canvas.style.transformOrigin = origem; });	// Define o foco em cada um

	// Mostra as duas telas ao mesmo tempo, uma sobre a outra, e bloqueia os cliques no palco
	[zoom.fora, zoom.dentro, zoom.textosFora, zoom.textosDentro, zoom.fundoFora, zoom.fundoDentro, canvasNevoa, canvasPoeira].forEach(function (elemento) {	// Para cada camada do zoom
		elemento.hidden = false;									// Deixa visível
	});
	atualizarBotaoVoltar(destino);									// O botão de subir de nível já aparece (ou muda) no começo do zoom
	document.body.classList.add("em-transicao");					// O CSS tira os cliques do palco enquanto o zoom toca
	controlarOrbitas();												// Se o sistema já está visível, os planetas já começam a girar (função do sistema.js)
	controlarGiroDasGalaxias();											// O giro das galáxias para durante o zoom (as duas telas precisam coincidir) e a tela fica em dia com o ângulo atual (função do giro-galaxias.js)

	// Toca o zoom
	const animacoes = tocarZoom({									// Entrega cada camada à animação
		fora: zoom.fora, dentro: zoom.dentro,						// Telas
		fundoFora: zoom.fundoFora, fundoDentro: zoom.fundoDentro, nevoa: canvasNevoa, poeira: canvasPoeira,	// Fundos e poeira do zoom
		textosFora: zoom.textosFora, textosDentro: zoom.textosDentro	// Títulos e avisos
	}, quadros);

	let terminou = false;											// Vira verdadeiro quando o zoom já foi concluído (para concluir só uma vez)
	const transicao = {												// Guarda o zoom em andamento
		concluir: function () {										// Função que termina o zoom: deixa a tela de destino à mostra e limpa tudo
			if (terminou) return;									// Já concluído: não repete
			terminou = true;										// Anota que concluiu
			aplicarCena(destino);									// Estado final: só a tela de destino à mostra
			document.body.classList.remove("em-transicao");			// Libera os cliques no palco
			controlarGiroDasGalaxias();									// Sem zoom em andamento, o giro das galáxias pode voltar (função do giro-galaxias.js)
			canvasDoZoom.forEach(function (canvas) { canvas.style.transformOrigin = ""; });	// Limpa a origem dos fundos e da poeira
			animacoes.forEach(function (animacao) { animacao.cancel(); });	// Solta as animações (o estado final já foi aplicado, então nada pisca)
			if (transicaoAtual === transicao) transicaoAtual = null;	// Já não há zoom em andamento
			centralizarPalco(true);										// Em celular em pé, o palco desliza até o meio (a tela nova abre centralizada)
		}
	};
	transicaoAtual = transicao;										// Anota o zoom em andamento
	Promise.all(animacoes.map(function (animacao) { return animacao.finished; })).then(transicao.concluir).catch(function () { });	// Quando todas terminam, conclui (se forem canceladas, o erro é ignorado)
}

// Função que mostra a tela pedida: com zoom, se for possível e estiver ligado, ou na hora
// "galaxia" e "sistema" são os que a tela pedida mostra (null onde não se aplicam); "animar" diz se um zoom é bem-vindo
function mostrarCena(destino, galaxia, sistema, animar) {
	encerrarTransicao();											// Se havia um zoom em andamento, termina ele antes
	const origem = cenaAtual;										// Tela de onde saímos (já com o zoom anterior concluído)
	const galaxiaAntes = galaxiaMostrada;							// Galáxia que a tela da galáxia mostrava antes desta troca (variável do galaxia.js)
	// Prepara a tela da galáxia (título, fundo e sistemas): sempre ao ir para ela e, ao ir para um sistema, se a galáxia for outra
	if (destino === "galaxia" || (destino === "sistema" && (!galaxiaAntes || galaxiaAntes.id !== galaxia.id))) {
		mostrarGalaxiaNaTela(galaxia);								// Prepara a tela da galáxia
		prepararGiroDaGalaxiaGrande(galaxia);							// Prepara o giro da galáxia grande e dos sistemas sobre os braços, no ângulo atual (função do giro-galaxias.js)
	}
	if (destino === "sistema") mostrarSistemaNaTela(sistema);		// Prepara a tela do sistema (título, fundo, estrela e planetas) antes de mostrá-la
	const zoom = (animar && animacoesLigadas && destino !== origem) ? descreverZoom(origem, destino, galaxiaAntes) : null;	// Descrição do zoom, ou null se for para trocar na hora
	// Troca na hora ou com zoom
	if (zoom) {
		iniciarZoom(destino, zoom);									// Troca com o zoom
	} else {
		aplicarCena(destino);										// Troca na hora
		centralizarPalco(false);									// Em celular em pé, a tela nova abre com o palco centralizado
	}
}

/* ---------- Histórico do navegador ---------- */
// Função que abre uma galáxia a partir de um clique: cria uma entrada no histórico e mostra a galáxia com zoom
function abrirGalaxia(id) {
	const galaxia = galaxiaPorId(id);								// A galáxia clicada
	if (!galaxia) return;											// Se não existe mais, não faz nada
	history.pushState({ galaxia: id, interno: true }, "", montarUrl(id, null));	// Nova entrada no histórico (o botão voltar do navegador desfaz o zoom)
	mostrarCena("galaxia", galaxia, null, true);					// Mostra a galáxia, com zoom
}

// Função que abre um sistema da galáxia mostrada a partir de um clique: cria uma entrada no histórico e mostra o sistema com zoom
function abrirSistema(id) {
	if (!galaxiaMostrada) return;									// Sem galáxia à mostra, não há sistema para abrir
	const sistema = sistemaPorId(galaxiaMostrada.id, id);			// O sistema clicado
	if (!sistema) return;											// Se não existe mais, não faz nada
	history.pushState({ galaxia: galaxiaMostrada.id, sistema: id, interno: true }, "", montarUrl(galaxiaMostrada.id, id));	// Nova entrada no histórico
	mostrarCena("sistema", galaxiaMostrada, sistema, true);			// Mostra o sistema, com zoom
}

// Função que sobe um nível (botão "←" e tecla Esc): do sistema para a galáxia e da galáxia para o Universo
function voltarUmNivel() {
	const url = lerUrl();											// O que a URL pede agora (ela já vale no meio de um zoom)
	if (!url.galaxia) return;										// Já estamos no Universo
	// Se a tela foi aberta por um clique, a entrada anterior do histórico é a tela de cima: basta voltar nela
	if (history.state && history.state.interno) {
		history.back();												// O navegador volta e o evento popstate (abaixo) mostra a tela de cima
		return;														// Nada mais a fazer aqui
	}
	// A tela foi aberta direto pela URL: cria uma entrada nova para a tela de cima
	if (url.sistema) {
		history.pushState({ galaxia: url.galaxia }, "", montarUrl(url.galaxia, null));	// URL só com ?galaxia=
		mostrarCena("galaxia", galaxiaMostrada, null, true);		// Mostra a galáxia, com zoom
	} else {
		history.pushState({}, "", montarUrl(null, null));			// URL sem parâmetros
		mostrarCena("universo", null, null, true);					// Mostra o Universo, com zoom
	}
}

// Função que lê a URL e mostra a tela que ela pede (Universo, galáxia ou sistema); se a URL pede algo que não existe, limpa a URL até onde for válido
function mostrarTelaDaUrl(animar) {
	const url = lerUrl();											// Ids pedidos pela URL
	const galaxia = url.galaxia ? galaxiaPorId(url.galaxia) : null;	// A galáxia, se existir
	const sistema = (galaxia && url.sistema) ? sistemaPorId(galaxia.id, url.sistema) : null;	// O sistema, se existir nesta galáxia
	// Sistema válido: mostra o sistema
	if (galaxia && sistema) {
		mostrarCena("sistema", galaxia, sistema, animar);			// Mostra o sistema
		return;														// Pronto
	}
	// Galáxia válida (e sistema ausente ou inválido): mostra a galáxia
	if (galaxia) {
		if (url.sistema) history.replaceState({}, "", montarUrl(galaxia.id, null));	// Sistema que não existe: limpa só essa parte da URL
		mostrarCena("galaxia", galaxia, null, animar);				// Mostra a galáxia
		return;														// Pronto
	}
	// Nada válido: mostra o Universo
	if (url.galaxia || url.sistema) history.replaceState({}, "", montarUrl(null, null));	// Galáxia que não existe: limpa a URL
	mostrarCena("universo", null, null, animar);					// Mostra o Universo
}

// Quando o usuário usa os botões voltar e avançar do navegador, mostra a tela que a URL indica
window.addEventListener("popstate", function () {					// Evento disparado ao navegar pelo histórico
	mostrarTelaDaUrl(true);											// Mostra a tela da URL, com zoom se possível
});

/* ---------- Cliques, teclado e botões ---------- */
// Função que diz se um clique é "comum" (botão esquerdo, sem Ctrl, Shift, Alt ou Cmd); nos outros casos o navegador abre o link do jeito dele (nova aba, por exemplo)
function cliqueComum(evento) {
	return evento.button === 0 && !evento.ctrlKey && !evento.shiftKey && !evento.altKey && !evento.metaKey;	// Verdadeiro só para o clique simples
}

// Clique numa galáxia do Universo: em vez de abrir outra página, faz o zoom (um único ouvinte para todas as galáxias)
camadaGalaxias.addEventListener("click", function (evento) {		// Evento de clique na camada das galáxias
	const link = evento.target.closest("a.galaxia-mini");			// Link da galáxia clicada (ou null se o clique foi em outro lugar)
	if (!link || !cliqueComum(evento)) return;						// Clique fora de uma galáxia ou com teclas especiais: ignora
	evento.preventDefault();										// Impede o navegador de abrir o link como uma página nova
	abrirGalaxia(link.getAttribute("data-galaxia-id"));				// Abre a galáxia com zoom
});

// Clique no cartão de uma galáxia: o mesmo que clicar na galáxia (um único ouvinte para todos os cartões)
camadaCartoesUniverso.addEventListener("click", function (evento) {	// Evento de clique na camada dos cartões do Universo
	const cartao = evento.target.closest("[data-galaxia-id]");		// Cartão clicado (ou null se o clique foi em outro lugar)
	if (!cartao || !cliqueComum(evento)) return;					// Clique fora de um cartão ou com teclas especiais: ignora
	abrirGalaxia(cartao.getAttribute("data-galaxia-id"));			// Abre a galáxia com zoom
});

// Clique num sistema da galáxia: faz o zoom até ele (um único ouvinte para todos os sistemas)
camadaSistemas.addEventListener("click", function (evento) {		// Evento de clique na camada dos sistemas
	const link = evento.target.closest("a.sistema");				// Link do sistema clicado (ou null se o clique foi em outro lugar)
	if (!link || !cliqueComum(evento)) return;						// Clique fora de um sistema ou com teclas especiais: ignora
	evento.preventDefault();										// Impede o navegador de abrir o link como uma página nova
	abrirSistema(link.getAttribute("data-sistema-id"));				// Abre o sistema com zoom
});

// Clique no cartão de um sistema: o mesmo que clicar no sistema (um único ouvinte para todos os cartões)
camadaCartoesGalaxia.addEventListener("click", function (evento) {		// Evento de clique na camada dos cartões da galáxia (camadaCartoesGalaxia vem do cartoes-galaxia.js)
	const cartao = evento.target.closest("[data-sistema-id]");			// Cartão clicado (ou null se o clique foi em outro lugar)
	if (!cartao || !cliqueComum(evento)) return;						// Clique fora de um cartão ou com teclas especiais: ignora
	abrirSistema(cartao.getAttribute("data-sistema-id"));				// Abre o sistema com zoom
});

// Quando o mouse (ou o teclado) fica um instante numa galáxia ou no cartão dela, já desenha a tela dela, para o clique ser instantâneo
function agendarPreparoGalaxia(evento) {
	const link = evento.target.closest("[data-galaxia-id]");		// Galáxia ou cartão sob o mouse (ou null)
	if (!link) return;												// Fora de uma galáxia: ignora
	clearTimeout(esperaPreparo);									// Cancela a espera anterior
	esperaPreparo = setTimeout(function () {						// Espera um pouco, para não desenhar à toa quando o mouse só passa
		const galaxia = galaxiaPorId(link.getAttribute("data-galaxia-id"));	// A galáxia sob o mouse
		if (!galaxia || transicaoAtual) return;						// Sumiu ou há um zoom tocando: não prepara agora
		renderizarFundo(galaxia);									// Desenha estrelas e galáxia grande no canvas (só refaz se for outra galáxia)
	}, ATRASO_PREPARO);												// Tempo de espera
}
camadaGalaxias.addEventListener("pointerover", agendarPreparoGalaxia);	// Mouse (ou dedo) entrou numa galáxia
camadaGalaxias.addEventListener("focusin", agendarPreparoGalaxia);		// Teclado chegou numa galáxia
camadaGalaxias.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu: cancela a espera
camadaCartoesUniverso.addEventListener("pointerover", agendarPreparoGalaxia);	// Mouse entrou no cartão de uma galáxia
camadaCartoesUniverso.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu do cartão: cancela a espera

// O mesmo para os sistemas: o fundo de estrelas do sistema é desenhado antes do clique
function agendarPreparoSistema(evento) {
	const link = evento.target.closest("[data-sistema-id]");		// Sistema ou cartão sob o mouse (ou null)
	if (!link) return;												// Fora de um sistema: ignora
	clearTimeout(esperaPreparo);									// Cancela a espera anterior
	esperaPreparo = setTimeout(function () {						// Espera um pouco, para não desenhar à toa quando o mouse só passa
		const sistema = galaxiaMostrada ? sistemaPorId(galaxiaMostrada.id, link.getAttribute("data-sistema-id")) : null;	// O sistema sob o mouse
		if (!sistema || transicaoAtual) return;						// Sumiu ou há um zoom tocando: não prepara agora
		renderizarFundoDoSistema(sistema);							// Desenha as estrelas do sistema no canvas (só refaz se for outro sistema)
	}, ATRASO_PREPARO);												// Tempo de espera
}
camadaSistemas.addEventListener("pointerover", agendarPreparoSistema);	// Mouse (ou dedo) entrou num sistema
camadaSistemas.addEventListener("focusin", agendarPreparoSistema);		// Teclado chegou num sistema
camadaSistemas.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu: cancela a espera
camadaCartoesGalaxia.addEventListener("pointerover", agendarPreparoSistema);	// Mouse entrou no cartão de um sistema
camadaCartoesGalaxia.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu do cartão: cancela a espera

// Botão "←": volta pelo histórico em vez de abrir outra página
linkVoltar.addEventListener("click", function (evento) {			// Evento de clique no botão
	if (!cliqueComum(evento)) return;								// Com teclas especiais, deixa o navegador agir
	evento.preventDefault();										// Impede o navegador de abrir o link como uma página nova
	voltarUmNivel();												// Sobe um nível
});

// Tecla Esc: sobe um nível
document.addEventListener("keydown", function (evento) {			// Evento de tecla pressionada
	if (evento.key === "Escape") voltarUmNivel();					// Esc sobe um nível (a função ignora se já estamos no Universo)
});

// Botão de animações: liga ou desliga o zoom e as órbitas e guarda a escolha
botaoAnimacoes.addEventListener("click", function () {				// Evento de clique no botão
	animacoesLigadas = !animacoesLigadas;							// Inverte a escolha
	salvarAnimacoes(animacoesLigadas);								// Guarda no navegador
	atualizarBotaoAnimacoes();										// Atualiza o texto e o estado do botão
	controlarOrbitas();												// Liga ou desliga o giro dos planetas na hora (função do sistema.js)
	controlarGiroDasGalaxias();											// Liga ou desliga o giro das galáxias na hora (função do giro-galaxias.js)
});

// Mede onde termina o grupo de botões do topo e guarda isso numa variável do CSS (--acoes-fundo); em telas estreitas o título usa essa medida para ficar logo abaixo dos botões, mesmo que eles quebrem em duas linhas
function medirBarraDoTopo() {
	const fundo = barraDoTopo.getBoundingClientRect().bottom;		// Distância do topo da janela até a borda de baixo dos botões
	document.documentElement.style.setProperty("--acoes-fundo", Math.round(fundo) + "px");	// Guarda a medida para o CSS usar
}

// Mede de novo sempre que o grupo de botões mudar de tamanho (janela, texto de um botão, botão "voltar" que aparece ou some); medir só guarda uma variável, então não gera ciclo
if ("ResizeObserver" in window) new ResizeObserver(medirBarraDoTopo).observe(barraDoTopo);	// Navegadores modernos avisam sozinhos quando o tamanho muda
else window.addEventListener("resize", medirBarraDoTopo);			// Plano B: mede quando a janela muda de tamanho
medirBarraDoTopo();													// Primeira medida, logo ao abrir a página

// Função que leva a rolagem de lado para o meio do palco (só faz algo quando o palco é mais largo que a janela, como no celular em pé, onde quem rola é o body); "suave" faz o palco deslizar até lá em vez de pular
function centralizarPalco(suave) {
	const sobra = palcoDasCenas.offsetWidth - document.body.clientWidth;	// Quanto o palco passa da largura visível do body (zero ou menos: cabe inteiro, nada a fazer)
	if (sobra <= 1) return;											// O palco cabe na janela: não há o que centralizar
	document.body.scrollTo({ left: sobra / 2, top: 0, behavior: suave && animacoesLigadas ? "smooth" : "auto" });	// Vai para o meio; o deslizar só acontece se as animações estiverem ligadas
}

// Quando o celular gira (em pé <-> deitado) o palco muda de tamanho: o meio dele volta para o meio da janela
celularEmPe.addEventListener("change", function () {				// Evento disparado quando a janela passa a ser (ou deixa de ser) de celular em pé
	requestAnimationFrame(function () { centralizarPalco(false); });	// Espera o CSS novo valer e só então centraliza
});

// Função que põe de novo no lugar certo tudo o que é medido em pixels da janela
function reposicionarCartoes() {
	posicionarCartoesDoUniverso();									// Cartões das galáxias (função do universo.js)
	atualizarEscalaDosCartoes();									// Cartões dos planetas: voltam ao tamanho certo na tela (função do sistema.js)
	reposicionarCartoesDaGalaxia(false);								// Cartões dos sistemas da galáxia: medem e escolhem o lugar de novo (função do cartoes-galaxia.js)
}

// Quando a janela muda de tamanho, os cartões que andam em pixels são colocados de novo no lugar certo
window.addEventListener("resize", reposicionarCartoes);			// Evento disparado quando a janela muda de tamanho

// Quando o palco é arrastado de lado, os cartões das galáxias (que ficam numa camada fixa da janela) acompanham o palco; no máximo uma vez por quadro, para não pesar
let quadroDaRolagem = 0;											// Número do quadro já pedido (0 = nenhum pedido)
document.body.addEventListener("scroll", function () {				// Evento disparado quando o body rola (o que só acontece em celular em pé)
	if (quadroDaRolagem) return;									// Já há um reposicionamento pedido para o próximo quadro
	quadroDaRolagem = requestAnimationFrame(function () {			// Pede para reposicionar no próximo quadro
		quadroDaRolagem = 0;										// Libera para um novo pedido
		posicionarCartoesDoUniverso();								// Cartões das galáxias andam junto com o palco (função do universo.js)
		reposicionarCartoesDaGalaxia(true);								// Cartões dos sistemas da galáxia andam junto com o palco (função do cartoes-galaxia.js)
	});
}, { passive: true });												// "passive": avisa o navegador que este ouvinte não segura a rolagem

// Cópia dos dados salvos no momento em que a página abriu (serve para saber se algo mudou enquanto ela esteve "guardada" no cache do navegador)
const dadosAoAbrir = localStorage.getItem(CHAVE);					// Texto salvo no localStorage (CHAVE vem do dados.js)

// Função que diz se a tela do Sistema (velha, vinda do cache do navegador) ainda desenha algum planeta que já foi apagado dos dados
function desenhaPlanetaApagado() {
	if (cenaAtual !== "sistema" || sistemaMostrado === null) return false;	// Só importa na tela do Sistema (sistemaMostrado vem do sistema.js)
	// Se os dados estiverem ilegíveis, não dá para conferir
	try {
		const existentes = listarPlanetas(sistemaMostrado.id).map(function (planeta) { return planeta.id; });	// Ids das anotações que existem agora neste sistema (função do dados.js)
		const desenhados = Array.from(camadaPlanetas.querySelectorAll("a.planeta"));	// Planetas que a tela velha desenha (camadaPlanetas vem do sistema.js)
		return desenhados.some(function (planeta) { return !existentes.includes(planeta.dataset.planetaId); });	// Verdadeiro se algum planeta desenhado já não está nos dados
	} catch (erro) {
		return false;													// Sem conseguir conferir, não esconde nada (só recarrega, como antes)
	}
}

// Se a página voltou do "cache de ida e volta" do navegador (por exemplo, ao voltar da anotação ou do Cadastro), só recarrega se os dados mudaram; sem mudança, a tela volta na hora, do jeito que estava
window.addEventListener("pageshow", function (evento) {			// Evento disparado quando a página é mostrada
	// Página vinda do cache com dados diferentes: recarrega para ler os dados novos
	if (evento.persisted && localStorage.getItem(CHAVE) !== dadosAoAbrir) {
		// Depois de apagar uma anotação, a tela velha ainda mostraria o planeta apagado: ela é escondida até a página nova ficar pronta (a página nova nasce escondida e se mostra sozinha, como em toda abertura)
		if (desenhaPlanetaApagado()) document.documentElement.classList.add("carregando");	// Esconde a página velha (o mesmo esconderijo do início da página)
		location.reload();												// Recarrega para ler os dados novos
	}
});

/* ---------- Início ---------- */
// Abre a página: desenha o Universo e mostra a tela que a URL pede (sem zoom)
renderizarUniverso();												// Desenha as galáxias do Universo (função do universo.js)
prepararGiroDasGalaxias();												// Separa o que gira em cada miniatura e mostra o ângulo atual (função do giro-galaxias.js)
atualizarBotaoAnimacoes();											// Mostra o estado inicial do botão de animações
mostrarTelaDaUrl(false);											// Mostra a tela da URL, sem zoom
centralizarPalco(false);											// Em celular em pé, começa com o palco centralizado (o meio do palco é o meio da tela)
document.documentElement.classList.remove("carregando");			// A tela certa já está escolhida: tira o esconderijo do index.html