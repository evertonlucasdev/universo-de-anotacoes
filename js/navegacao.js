/* Controla qual tela está à mostra (Universo, Galáxia ou Sistema), o histórico do navegador (botão voltar) e o zoom entre as telas (usa galaxia.js, sistema.js, giro-galaxias.js, nevoa.js e transicao.js) */

/* ---------- Elementos e constantes ---------- */
const palcoDasCenas = document.querySelector("#palco");				// Palco (serve para descobrir onde o mapa está na janela)
const cenaUniverso = document.querySelector("#cena-universo");		// Tela do Universo (SVG com as galáxias)
const cenaGalaxia = document.querySelector("#cena-galaxia");		// Tela da Galáxia (galáxia grande e sistemas)
const textosUniverso = document.querySelector("#textos-universo");	// Título e aviso do Universo
const textosGalaxia = document.querySelector("#textos-galaxia");	// Título e aviso da Galáxia
const textosSistema = document.querySelector("#textos-sistema");	// Título e aviso do Sistema
const linkVoltar = document.querySelector("#link-voltar");			// Botão "←" da barra do topo, que sobe um nível
const tituloBarra = document.querySelector("#titulo-barra");		// Nome do lugar, na barra do topo
const subtituloBarra = document.querySelector("#subtitulo-barra");	// Nome do nível de cima, embaixo do título (só na tela do sistema)
const botaoMenu = document.querySelector("#botao-menu");			// Botão de três pontos que abre o menu de opções
const menuOpcoes = document.querySelector("#menu-opcoes");			// Menu de opções (janelinha <dialog>)
const botaoAnimacoes = document.querySelector("#botao-animacoes");	// Chave do menu que liga e desliga as animações
const estadoAnimacoes = document.querySelector("#estado-animacoes");	// Estado escrito ao lado da chave ("Ligadas" ou "Desligadas")
const botaoModo = document.querySelector("#botao-modo");			// Botão da barra que troca entre Lista e Mapa (some em tela larga, onde os dois aparecem juntos)
const menuRenomear = document.querySelector("#menu-renomear");		// Item do menu que renomeia o lugar mostrado (o edicao.js cuida do toque)
const menuApagar = document.querySelector("#menu-apagar");			// Item do menu que apaga o lugar mostrado (o edicao.js cuida do toque)
const divisorDoNivel = document.querySelector("#menu-divisor-nivel");	// Fio que separa esses dois itens do resto do menu
const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");	// Verdadeiro se a pessoa pediu menos movimento nas configurações do aparelho
const TITULO_UNIVERSO = "Universo de Anotações";					// Título da aba do navegador quando o Universo está à mostra
const NOME_DO_UNIVERSO = "Universo";								// Nome do lugar na barra do topo (como "UFS" ou "7° Período"; o nome do app inteiro não cabe ao lado do botão Mapa num celular de 360px)
const CHAVE_ANIMACOES = "anotaverso-zoom";							// Nome sob o qual a escolha fica guardada no navegador (o nome antigo foi mantido para não perder a escolha já feita)
const ATRASO_PREPARO = 400;											// Quanto tempo (ms) o mouse precisa ficar sobre uma galáxia ou um sistema para a tela dele ser preparada antes do clique
const NIVEIS = ["universo", "galaxia", "sistema"];					// As telas, do nível mais alto ao mais baixo (o zoom só liga telas vizinhas nesta lista)

/* ---------- Estado ---------- */
let cenaAtual = "universo";											// Tela à mostra agora: "universo", "galaxia" ou "sistema"
let transicaoAtual = null;											// Zoom em andamento (null quando não há nenhum)
let animacoesLigadas = lerAnimacoesSalvas();						// Se as animações (zoom, giro e órbitas) estão ligadas
let esperaPreparo = null;											// Relógio que espera o mouse parar sobre uma galáxia ou um sistema
let universoDesenhado = false;										// Verdadeiro depois que as galáxias do Universo foram desenhadas no mapa (no modo Lista isso espera o mapa aparecer)

/* ---------- Botão de animações ---------- */
// Função que descobre se as animações devem estar ligadas: nunca, para quem pediu menos movimento nas configurações do aparelho; senão, vale a escolha guardada (sem escolha, ligadas)
function lerAnimacoesSalvas() {
	if (movimentoReduzido.matches) return false;					// O pedido do aparelho vale mais que a chave do menu
	try {	// O armazenamento do navegador pode estar bloqueado, por isso o try
		return localStorage.getItem(CHAVE_ANIMACOES) !== "0";		// "0" é a escolha de desligar; "1" ou nada guardado, ligadas
	} catch (erro) {
		return true;												// Sem armazenamento: ligadas
	}
}

// Função que guarda a escolha das animações no navegador
function salvarAnimacoes(ligadas) {
	try {	// O armazenamento do navegador pode estar bloqueado, por isso o try
		localStorage.setItem(CHAVE_ANIMACOES, ligadas ? "1" : "0");	// Guarda "1" para ligadas e "0" para desligadas
	} catch (erro) {
		// Sem armazenamento: a escolha vale só até fechar a página
	}
}

// Função que atualiza o estado da chave de animações (posição da chave e texto ao lado dela)
function atualizarBotaoAnimacoes() {
	document.body.classList.toggle("sem-animacoes", !animacoesLigadas);	// O CSS usa esta classe para tirar o fade de entrada e as transições dos cartões quando as animações estão desligadas
	estadoAnimacoes.textContent = movimentoReduzido.matches ? "Desligadas pelo aparelho" : animacoesLigadas ? "Ligadas" : "Desligadas";	// Estado escrito ao lado da chave
	botaoAnimacoes.setAttribute("aria-disabled", movimentoReduzido.matches ? "true" : "false");	// Com o pedido do aparelho, a chave não muda nada (o CSS a deixa apagada e os leitores de tela avisam)
	botaoAnimacoes.setAttribute("aria-checked", animacoesLigadas ? "true" : "false");	// Posição da chave (o CSS desenha por este atributo) e estado para os leitores de tela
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
	return posicoesDoUniverso()[indice] || null;					// Ponto reservado (ou null se o índice for -1 ou passar da lista)
}

// Função que diz onde o sistema está no mapa da galáxia (ponto do mapa); devolve null se ele ficou sem posição
function pontoDoSistema(galaxiaId, id) {
	const indice = listarSistemas(galaxiaId).findIndex(s => s.id === id);	// Posição do sistema na lista (o i-ésimo sistema usa o i-ésimo ponto dos braços)
	const p = parametrosDaGalaxia(galaxiaId);						// "Jeito" da galáxia
	const ponto = posicoesDosSistemas(p, geometriaDaGalaxia(p))[indice];	// Ponto reservado nos braços, sem giro (ou undefined se o índice for -1 ou passar da lista)
	return ponto ? girarPontoDaGalaxia(galaxiaId, ponto) : null;		// Com o giro de agora (função do giro-galaxias.js), ou null se não há ponto
}

/* ---------- Troca de tela ---------- */
// Função que deixa a barra do topo certa para a tela recebida: nome do lugar, nome do nível de cima e o botão "←" com o destino dele (o botão some no Universo)
function atualizarBarra(destino) {
	linkVoltar.hidden = destino === "universo";						// No Universo não há para onde subir
	subtituloBarra.hidden = destino !== "sistema";					// O nome do nível de cima só aparece na tela do sistema
	// Menu: renomear e apagar valem para a galáxia ou o sistema mostrado; no Universo somem
	const palavra = destino === "galaxia" ? "galáxia" : "sistema";	// Como o lugar se chama
	menuRenomear.hidden = destino === "universo";					// Some no Universo
	menuApagar.hidden = destino === "universo";						// Some no Universo
	divisorDoNivel.hidden = destino === "universo";					// O fio também
	menuRenomear.textContent = "Renomear " + palavra;				// "Renomear galáxia" ou "Renomear sistema"
	menuApagar.textContent = "Apagar " + palavra + "…";				// As reticências dizem que vem uma pergunta antes
	if (destino === "universo") {
		tituloBarra.textContent = NOME_DO_UNIVERSO;					// Nome do lugar
	}
	if (destino === "galaxia") {
		tituloBarra.textContent = galaxiaMostrada.nome;				// Nome da galáxia (textContent: texto seguro)
		linkVoltar.setAttribute("aria-label", "Voltar para o Universo");	// O que o "←" faz, para os leitores de tela
		linkVoltar.setAttribute("href", montarUrl(null, null));		// Destino real do link (vale se abrir em nova aba)
	}
	if (destino === "sistema") {
		tituloBarra.textContent = sistemaMostrado.nome;				// Nome do sistema
		subtituloBarra.textContent = galaxiaMostrada.nome;			// Nome da galáxia, embaixo
		linkVoltar.setAttribute("aria-label", "Voltar para " + galaxiaMostrada.nome);	// O que o "←" faz, para os leitores de tela
		linkVoltar.setAttribute("href", montarUrl(galaxiaMostrada.id, null));	// Destino real do link (vale se abrir em nova aba)
	}
}

// Função que deixa a tela pedida à mostra, sem animação (é também o estado final de cada zoom)
// No modo Lista (celular) o mapa inteiro fica escondido: com as telas escondidas, o giro das galáxias, as órbitas e os cartões param sozinhos
function aplicarCena(destino) {
	cenaAtual = destino;											// Anota a tela à mostra
	document.body.dataset.cena = destino;							// Também no <body>, para o CSS ou testes poderem usar
	const mapa = mapaVisivel();										// O mapa está à vista? (função do lista.js)
	cenaUniverso.hidden = !mapa || destino !== "universo";			// Universo: aparece só se o destino é o Universo
	cenaGalaxia.hidden = !mapa || destino !== "galaxia";			// Galáxia: aparece só se o destino é a galáxia
	cenaSistema.hidden = !mapa || destino !== "sistema";			// Sistema: aparece só se o destino é o sistema
	textosUniverso.hidden = !mapa || destino !== "universo";		// Aviso e cartões do Universo
	textosGalaxia.hidden = !mapa || destino !== "galaxia";			// Aviso e cartões da galáxia
	textosSistema.hidden = !mapa || destino !== "sistema";			// Aviso do sistema
	canvasUniverso.hidden = !mapa || destino !== "universo";		// Fundo do Universo (variável do fundo-universo.js)
	canvasEstrelas.hidden = !mapa || destino !== "galaxia";			// Estrelas da galáxia (variável do fundo.js)
	canvasFundoSistema.hidden = !mapa || destino !== "sistema";		// Estrelas do sistema (variável do fundo.js)
	canvasNevoa.hidden = true;										// A poeira do zoom só existe durante o zoom
	canvasPoeira.hidden = true;										// Os grãozinhos também
	atualizarBarra(destino);										// Nome do lugar e botão de subir de nível
	atualizarLista(destino, galaxiaMostrada, sistemaMostrado, false);	// A lista mostra o mesmo lugar (função do lista.js; não refaz se já estiver nele)
	// Título da aba do navegador: o nome do que está à mostra
	if (destino === "universo") document.title = TITULO_UNIVERSO;	// Universo
	if (destino === "galaxia") document.title = galaxiaMostrada.nome;	// Galáxia
	if (destino === "sistema") document.title = sistemaMostrado.nome + " — " + galaxiaMostrada.nome;	// Sistema
	posicionarCartoesDoUniverso();									// Com o Universo à mostra, os cartões das galáxias medem a tela (função do universo.js)
	acertarCartoesDosPlanetas();									// O mesmo para os cartões dos planetas, com o sistema à mostra (função do sistema.js)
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
			escala: geo.raio / (raioMedioDasGalaxias() * p.tamanho)	// Quantas vezes a galáxia cresce da miniatura até a versão grande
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
		centro: centroDoSistema(),									// Onde fica o centro do sistema grande (função do sistema.js)
		escala: escalaDoSistema() / escalaDaMiniatura()				// Quantas vezes o sistema cresce da miniatura até a versão grande: o sistema.js dá a escala em relação ao desenho base e a miniatura já aparece ampliada (escalaDaMiniatura, no sistemas.js)
	};
}

// Função que faz o zoom entre as telas descritas por "zoom" (resultado do descreverZoom); "destino" é a tela que fica à mostra no fim
function iniciarZoom(destino, zoom) {
	const entrando = NIVEIS.indexOf(destino) > NIVEIS.indexOf(cenaAtual);	// Verdadeiro se o destino é um nível mais baixo (zoom para dentro)
	const quadros = calcularQuadros(zoom.escala, zoom.ponto, zoom.centro, entrando);	// Quadros-chave de todas as camadas (função do transicao.js)

	// Ponto de onde o fundo e a névoa crescem: o mesmo "foco" do zoom do mapa, só que em pixels da janela
	const caixa = palcoDasCenas.getBoundingClientRect();			// Onde o palco está na janela
	const pixelPorUnidade = caixa.width / formatoDoMapa.largura;	// Quantos pixels vale cada unidade do mapa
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
	atualizarBarra(destino);										// A barra do topo já mostra o lugar de destino no começo do zoom
	atualizarLista(destino, galaxiaMostrada, sistemaMostrado, false);	// A lista também (em tela larga ela fica ao lado do mapa; função do lista.js)
	document.body.classList.add("em-transicao");					// O CSS tira os cliques do palco enquanto o zoom toca
	acertarCartoesDosPlanetas();									// Se o destino é um sistema, os cartões dele já podem ser medidos (função do sistema.js)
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
		}
	};
	transicaoAtual = transicao;										// Anota o zoom em andamento
	Promise.all(animacoes.map(function (animacao) { return animacao.finished; })).then(transicao.concluir).catch(function () { });	// Quando todas terminam, conclui (se forem canceladas, o erro é ignorado)
}

// Função que mostra a tela pedida: com zoom, se for possível e estiver ligado, ou na hora
// "galaxia" e "sistema" são os que a tela pedida mostra (null onde não se aplicam); "animar" diz se um zoom é bem-vindo
function mostrarCena(destino, galaxia, sistema, animar) {
	encerrarTransicao();											// Se havia um zoom em andamento, termina ele antes
	acertarDesfazer(chaveDoLugar(destino, galaxia, sistema));		// Aviso "Desfazer": aparece no sistema de onde a anotação foi apagada e some ao mudar de tela (função do desfazer.js; antes de medir o palco, que cabe acima dele)
	const origem = cenaAtual;										// Tela de onde saímos (já com o zoom anterior concluído)
	const galaxiaAntes = galaxiaMostrada;							// Galáxia que a tela da galáxia mostrava antes desta troca (variável do galaxia.js)
	// Com o mapa à vista, prepara as telas dele
	if (mapaVisivel()) {
		desenharUniversoSePreciso();								// O Universo pode não ter sido desenhado ainda (a página abriu no modo Lista)
		const galaxiaOutra = mapaAtrasado || !galaxiaAntes || !galaxia || galaxiaAntes.id !== galaxia.id;	// A tela da galáxia não mostra a galáxia pedida (ou ficou para trás no modo Lista); no Universo não há galáxia pedida
		// Prepara a tela da galáxia (fundo e sistemas): sempre ao ir para ela e, ao ir para um sistema, se a galáxia for outra
		if (destino === "galaxia" || (destino === "sistema" && galaxiaOutra)) {
			mostrarGalaxiaNaTela(galaxia);							// Prepara a tela da galáxia
			prepararGiroDaGalaxiaGrande(galaxia);					// Prepara o giro da galáxia grande e dos sistemas sobre os braços, no ângulo atual (função do giro-galaxias.js)
		}
		if (destino === "sistema") mostrarSistemaNaTela(sistema);	// Prepara a tela do sistema (fundo, estrela e planetas) antes de mostrá-la
		mapaAtrasado = false;										// O mapa está em dia com o lugar novo
	} else {
		// Modo Lista: só guarda o lugar novo; o mapa é desenhado quando aparecer (a galáxia grande leva cerca de um segundo para ser desenhada, e a lista abre na hora)
		if (galaxia) galaxiaMostrada = galaxia;						// Galáxia do lugar novo (variável do galaxia.js)
		if (sistema) sistemaMostrado = sistema;						// Sistema do lugar novo (variável do sistema.js)
		mapaAtrasado = true;										// O mapa ficou para trás (variável do lista.js)
	}
	const zoom = (animar && animacoesLigadas && mapaVisivel() && destino !== origem) ? descreverZoom(origem, destino, galaxiaAntes) : null;	// Descrição do zoom, ou null se for para trocar na hora (sem o mapa à vista, nunca há zoom)
	// Troca na hora ou com zoom
	if (zoom) {
		iniciarZoom(destino, zoom);									// Troca com o zoom
	} else {
		aplicarCena(destino);										// Troca na hora
	}
}

/* ---------- Lista ou Mapa ---------- */
// Função que desenha as galáxias do Universo e o fundo dele, se ainda faltar (no modo Lista isso espera o mapa aparecer)
function desenharUniversoSePreciso() {
	if (fundoUniversoAtrasado) desenharFundoUniversoSeVisivel();	// Fundo do Universo no tamanho atual da janela (funções do fundo-universo.js)
	if (universoDesenhado) return;									// As galáxias já estão desenhadas
	renderizarUniverso();											// Desenha as galáxias do Universo (função do universo.js)
	prepararGiroDasGalaxias();										// Separa o que gira em cada miniatura e mostra o ângulo atual (função do giro-galaxias.js)
	universoDesenhado = true;										// Anota que já desenhou
}

// Função que põe o mapa em dia com o lugar mostrado: chamada quando ele aparece depois de ficar escondido no modo Lista
function redesenharMapa() {
	desenharUniversoSePreciso();									// Universo e fundo dele
	if (!mapaAtrasado) return;										// O resto já está em dia
	mapaAtrasado = false;											// Vai ficar em dia agora
	// Telas da galáxia e do sistema (o fundo de cada uma só é refeito se a galáxia, o sistema ou o tamanho da janela mudou)
	if (cenaAtual !== "universo" && galaxiaMostrada) {
		mostrarGalaxiaNaTela(galaxiaMostrada);						// Galáxia mostrada
		prepararGiroDaGalaxiaGrande(galaxiaMostrada);				// Giro dela (função do giro-galaxias.js)
	}
	if (cenaAtual === "sistema" && sistemaMostrado) mostrarSistemaNaTela(sistemaMostrado);	// Sistema mostrado
}

// Função que acerta a página depois de trocar entre Lista e Mapa (pelo botão da barra ou porque a janela passou a caber os dois lado a lado, ou deixou de caber)
function ajustarAoModo() {
	encerrarTransicao();											// Termina um zoom em andamento, se houver
	if (mapaVisivel()) window.scrollTo(0, 0);						// A página volta ao topo (no modo Lista ela rolava; no mapa quem rola é o palco)
	aplicarCena(cenaAtual);											// Mostra ou esconde as telas do mapa já (os giros e as órbitas param ou voltam sozinhos)
	if (!mapaVisivel()) return;										// Lista: nada mais a fazer
	// Mapa ainda não desenhado (ou para trás): desenhar pode levar uma fração de segundo, mais no celular; a tela troca primeiro e o desenho vem no quadro seguinte, para o toque ter resposta na hora
	if (mapaAtrasado || !universoDesenhado || fundoUniversoAtrasado) {
		requestAnimationFrame(function () {							// Espera a tela trocada ser pintada...
			setTimeout(function () {								// ...e desenha logo depois
				if (!mapaVisivel()) return;							// Voltou para a lista antes: fica para a próxima vez
				redesenharMapa();									// O mapa alcança o lugar mostrado
				aplicarCena(cenaAtual);								// Liga de novo os giros e as órbitas, agora com o que girar
				reposicionarCartoes();								// Os cartões dos nomes medem o palco de novo
			}, 0);
		});
		return;
	}
	reposicionarCartoes();											// Os cartões dos nomes medem o palco de novo
}

// Botão "Mapa"/"Lista" da barra: troca o modo e guarda a escolha (o texto do botão muda pelo CSS)
botaoModo.addEventListener("click", function () {					// Evento de clique no botão
	trocarModoDaTela();												// Troca e guarda (função do lista.js)
	ajustarAoModo();												// Acerta o mapa e a lista
});

// Janela que passou a caber a lista e o mapa lado a lado (ou deixou de caber): acerta a página
doisPaineis.addEventListener("change", ajustarAoModo);			// Evento da medida de tela larga (doisPaineis vem do lista.js)

/* ---------- Histórico do navegador ---------- */
// Função que abre uma galáxia a partir de um clique: cria uma entrada no histórico e mostra a galáxia com zoom
function abrirGalaxia(id) {
	const galaxia = galaxiaPorId(id);								// A galáxia clicada
	if (!galaxia) return;											// Se não existe mais, não faz nada
	const url = lerUrl();											// O que a URL pede agora
	if (url.galaxia === id && !url.sistema) return;					// Segundo toque na mesma galáxia, que já está abrindo: não repete
	history.pushState({ galaxia: id, interno: true }, "", montarUrl(id, null));	// Nova entrada no histórico (o botão voltar do navegador desfaz o zoom)
	mostrarDepoisDeResponder(galaxia.nome);							// Mostra a galáxia, com zoom
}

// Função que responde ao toque na hora e só então mostra a tela que a URL já pede: com o mapa à vista, preparar uma tela leva uma fração de segundo (mais no celular), e sem isso o toque pareceria não ter funcionado
// "nome" é o do lugar que vai aparecer (ao abrir ou ao subir de nível): ele já troca na barra do topo
function mostrarDepoisDeResponder(nome) {
	clearTimeout(esperaPreparo);									// O preparo antecipado não é mais necessário
	// Modo Lista: a lista abre na hora, não há o que esperar
	if (!mapaVisivel()) {
		mostrarTelaDaUrl(true);										// Mostra já
		return;														// Pronto
	}
	encerrarTransicao();											// Termina um zoom em andamento, se houver
	tituloBarra.textContent = nome;									// A resposta ao toque: o nome do lugar novo...
	subtituloBarra.hidden = true;									// ...sozinho (o do nível de cima volta junto com a tela, se ela tiver um)
	requestAnimationFrame(function () {								// Espera a barra ser pintada...
		setTimeout(function () { mostrarTelaDaUrl(true); }, 0);		// ...e mostra a tela da URL, com zoom (se a pessoa já voltou, a URL já é a de cima, e é ela que vale)
	});
}

// Função que abre um sistema da galáxia mostrada a partir de um clique: cria uma entrada no histórico e mostra o sistema com zoom
function abrirSistema(id) {
	if (!galaxiaMostrada) return;									// Sem galáxia à mostra, não há sistema para abrir
	const sistema = sistemaPorId(galaxiaMostrada.id, id);			// O sistema clicado
	if (!sistema) return;											// Se não existe mais, não faz nada
	if (lerUrl().sistema === id) return;							// Segundo toque no mesmo sistema, que já está abrindo: não repete
	history.pushState({ galaxia: galaxiaMostrada.id, sistema: id, interno: true }, "", montarUrl(galaxiaMostrada.id, id));	// Nova entrada no histórico
	mostrarDepoisDeResponder(sistema.nome);							// Mostra o sistema, com zoom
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
	} else {
		history.pushState({}, "", montarUrl(null, null));			// URL sem parâmetros
	}
	mostrarDepoisDeResponder(nomeDoLugarDaUrl());					// Mostra a tela de cima, com zoom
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

// Função que diz o nome do lugar que a URL pede agora (o que não existe mais vale como o nível de cima, igual ao mostrarTelaDaUrl)
function nomeDoLugarDaUrl() {
	const url = lerUrl();											// Ids pedidos pela URL
	const galaxia = url.galaxia ? galaxiaPorId(url.galaxia) : null;	// A galáxia, se existir
	if (!galaxia) return NOME_DO_UNIVERSO;							// Sem galáxia: o Universo
	const sistema = url.sistema ? sistemaPorId(galaxia.id, url.sistema) : null;	// O sistema, se existir nesta galáxia
	return sistema ? sistema.nome : galaxia.nome;					// O nome do nível mais baixo que existe
}

// Quando o usuário usa o "←" da barra ou os botões voltar e avançar do navegador, mostra a tela que a URL indica
window.addEventListener("popstate", function () {					// Evento disparado ao navegar pelo histórico
	mostrarDepoisDeResponder(nomeDoLugarDaUrl());					// O nome já troca na barra; em seguida, a tela da URL, com zoom se possível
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

// Toque num item da lista que é uma galáxia ou um sistema: abre na mesma página, como no mapa (as anotações são links comuns e abrem a página da anotação)
listaNiveis.addEventListener("click", function (evento) {			// Evento de clique na lista (listaNiveis vem do lista.js)
	const link = evento.target.closest("a[data-galaxia-id], a[data-sistema-id]");	// Item tocado (ou null se foi uma anotação ou outro lugar)
	if (!link || !cliqueComum(evento)) return;						// Anotação, fora de um item ou com teclas especiais: o navegador segue o link
	evento.preventDefault();										// Impede o navegador de abrir o link como uma página nova
	if (link.dataset.sistemaId) abrirSistema(link.dataset.sistemaId);	// Sistema
	else abrirGalaxia(link.dataset.galaxiaId);						// Galáxia
});

// Clique no cartão de um sistema: o mesmo que clicar no sistema (um único ouvinte para todos os cartões)
camadaCartoesGalaxia.addEventListener("click", function (evento) {		// Evento de clique na camada dos cartões da galáxia (camadaCartoesGalaxia vem do cartoes-galaxia.js)
	const cartao = evento.target.closest("[data-sistema-id]");			// Cartão clicado (ou null se o clique foi em outro lugar)
	if (!cartao || !cliqueComum(evento)) return;						// Clique fora de um cartão ou com teclas especiais: ignora
	abrirSistema(cartao.getAttribute("data-sistema-id"));				// Abre o sistema com zoom
});

// Quando o mouse (ou o teclado) fica um instante numa galáxia ou no cartão dela, já desenha a tela dela, para o clique ser instantâneo
function agendarPreparoGalaxia(evento) {
	if (evento.pointerType === "touch") return;						// No toque não há "passar por cima": preparar aqui seguraria a tela no meio do toque
	const link = evento.target.closest("[data-galaxia-id]");		// Galáxia ou cartão sob o mouse (ou null)
	if (!link) return;												// Fora de uma galáxia: ignora
	clearTimeout(esperaPreparo);									// Cancela a espera anterior
	esperaPreparo = setTimeout(function () {						// Espera um pouco, para não desenhar à toa quando o mouse só passa
		const galaxia = galaxiaPorId(link.getAttribute("data-galaxia-id"));	// A galáxia sob o mouse
		if (!galaxia || transicaoAtual) return;						// Sumiu ou há um zoom tocando: não prepara agora
		renderizarFundo(galaxia);									// Desenha estrelas e galáxia grande no canvas (só refaz se for outra galáxia)
	}, ATRASO_PREPARO);												// Tempo de espera
}
camadaGalaxias.addEventListener("pointerover", agendarPreparoGalaxia);	// Mouse entrou numa galáxia
camadaGalaxias.addEventListener("focusin", agendarPreparoGalaxia);		// Teclado chegou numa galáxia
camadaGalaxias.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu: cancela a espera
camadaCartoesUniverso.addEventListener("pointerover", agendarPreparoGalaxia);	// Mouse entrou no cartão de uma galáxia
camadaCartoesUniverso.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu do cartão: cancela a espera
// Em tela larga, com o mapa ao lado, o mesmo vale para as galáxias da lista (no modo Lista o mapa nem é desenhado, então não há o que preparar)
function agendarPreparoPelaLista(evento) {
	if (mapaVisivel()) agendarPreparoGalaxia(evento);				// Só com o mapa à vista
}
listaNiveis.addEventListener("pointerover", agendarPreparoPelaLista);	// Mouse entrou num item da lista
listaNiveis.addEventListener("focusin", agendarPreparoPelaLista);		// Teclado chegou num item da lista
listaNiveis.addEventListener("pointerout", function () { clearTimeout(esperaPreparo); });	// O mouse saiu: cancela a espera

// O mesmo para os sistemas: o fundo de estrelas do sistema é desenhado antes do clique
function agendarPreparoSistema(evento) {
	if (evento.pointerType === "touch") return;						// No toque não há "passar por cima" (ver agendarPreparoGalaxia)
	const link = evento.target.closest("[data-sistema-id]");		// Sistema ou cartão sob o mouse (ou null)
	if (!link) return;												// Fora de um sistema: ignora
	clearTimeout(esperaPreparo);									// Cancela a espera anterior
	esperaPreparo = setTimeout(function () {						// Espera um pouco, para não desenhar à toa quando o mouse só passa
		const sistema = galaxiaMostrada ? sistemaPorId(galaxiaMostrada.id, link.getAttribute("data-sistema-id")) : null;	// O sistema sob o mouse
		if (!sistema || transicaoAtual) return;						// Sumiu ou há um zoom tocando: não prepara agora
		renderizarFundoDoSistema(sistema);							// Desenha as estrelas do sistema no canvas (só refaz se for outro sistema)
	}, ATRASO_PREPARO);												// Tempo de espera
}
camadaSistemas.addEventListener("pointerover", agendarPreparoSistema);	// Mouse entrou num sistema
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

// Tecla Esc: sobe um nível (com o menu ou uma janelinha aberta, o Esc só fecha o que está aberto, e quem cuida disso é o navegador)
document.addEventListener("keydown", function (evento) {			// Evento de tecla pressionada
	if (evento.key === "Escape" && !document.querySelector("dialog[open]")) voltarUmNivel();	// Esc sobe um nível (a função ignora se já estamos no Universo)
});

/* ---------- Menu de opções ---------- */
// Botão de três pontos: abre o menu (o navegador põe o foco no primeiro item e prende o Tab dentro dele)
botaoMenu.addEventListener("click", function () {					// Evento de clique no botão
	menuOpcoes.showModal();											// Abre o menu por cima de tudo
	botaoMenu.setAttribute("aria-expanded", "true");				// Avisa os leitores de tela que o menu está aberto
});

// Menu fechado (por Esc, pelo voltar do Android, por um toque fora ou por um item): o botão volta ao estado fechado
menuOpcoes.addEventListener("close", function () {					// Evento disparado quando a janelinha fecha
	botaoMenu.setAttribute("aria-expanded", "false");				// Avisa os leitores de tela que o menu fechou
});

// Toque fora do menu (no fundo escurecido): fecha o menu; o toque cai na própria janelinha só quando é fora do conteúdo dela
menuOpcoes.addEventListener("click", function (evento) {			// Evento de clique no menu
	if (evento.target === menuOpcoes) menuOpcoes.close();			// Fora do conteúdo: fecha
});

// Chave de animações: liga ou desliga o zoom e as órbitas e guarda a escolha (o menu fica aberto, para dar para ver a chave mudar)
botaoAnimacoes.addEventListener("click", function () {				// Evento de clique na chave
	if (movimentoReduzido.matches) return;							// O aparelho pede menos movimento: a chave não muda nada
	animacoesLigadas = !animacoesLigadas;							// Inverte a escolha
	salvarAnimacoes(animacoesLigadas);								// Guarda no navegador
	aplicarEscolhaDasAnimacoes();									// Vale na hora
});

// Função que põe a escolha das animações em prática: a chave do menu, as órbitas e o giro das galáxias
function aplicarEscolhaDasAnimacoes() {
	atualizarBotaoAnimacoes();										// Atualiza a chave e o texto ao lado
	controlarOrbitas();												// Liga ou desliga o giro dos planetas na hora (função do sistema.js)
	controlarGiroDasGalaxias();										// Liga ou desliga o giro das galáxias na hora (função do giro-galaxias.js)
}

// A pessoa mudou "reduzir movimento" nas configurações do aparelho com a página aberta: vale na hora
movimentoReduzido.addEventListener("change", function () {			// Evento da preferência do aparelho
	animacoesLigadas = lerAnimacoesSalvas();						// Sem o pedido do aparelho, volta a valer a escolha guardada
	if (!animacoesLigadas) encerrarTransicao();						// Um zoom em andamento termina já
	aplicarEscolhaDasAnimacoes();									// Vale na hora
});

// Quando o celular gira (em pé <-> deitado), o mapa muda de formato: as três telas são redesenhadas no mesmo lugar em que a pessoa estava
telaEmPe.addEventListener("change", function () {					// Evento da posição da tela (telaEmPe vem do espiral.js)
	encerrarTransicao();											// Termina um zoom em andamento, se houver (as contas dele são do formato antigo)
	if (!acertarFormatoDoMapa()) return;							// O formato não mudou (função do espiral.js)
	universoDesenhado = false;										// As galáxias do Universo são desenhadas de novo (o fundo dele, o fundo-universo.js já refaz quando a janela muda de tamanho)
	mapaAtrasado = true;											// As telas da galáxia e do sistema também (variável do lista.js)
	if (!mapaVisivel()) return;										// Modo Lista: o mapa espera aparecer
	redesenharMapa();												// Redesenha o lugar mostrado
	aplicarCena(cenaAtual);											// Liga de novo os giros e as órbitas, agora com os desenhos novos
	reposicionarCartoes();											// Os cartões dos nomes medem o palco de novo
});

// Função que põe de novo no lugar certo tudo o que é medido em pixels da janela
function reposicionarCartoes() {
	posicionarCartoesDoUniverso();									// Cartões das galáxias (função do universo.js)
	acertarCartoesDosPlanetas();									// Cartões dos planetas: voltam ao tamanho certo na tela (função do sistema.js)
	reposicionarCartoesDaGalaxia();									// Cartões dos sistemas da galáxia: medem e escolhem o lugar de novo (função do cartoes-galaxia.js)
}

// Quando a janela muda de tamanho, os cartões que andam em pixels são colocados de novo no lugar certo (no modo Lista, isso fica para quando o mapa aparecer)
window.addEventListener("resize", function () {						// Evento disparado quando a janela muda de tamanho
	if (mapaVisivel()) reposicionarCartoes();						// Só com o mapa à vista
});

// Cópia dos dados salvos no momento em que a página abriu (serve para saber se algo mudou enquanto ela esteve "guardada" no cache do navegador); muda junto quando esta página mesma cria, renomeia ou apaga algo
let dadosAoAbrir = localStorage.getItem(CHAVE);						// Texto salvo no localStorage (CHAVE vem do dados.js)

/* ---------- Depois de criar, renomear ou apagar (edicao.js) ---------- */
// Função que anota que os dados mudaram nesta página: o mapa inteiro é redesenhado quando for preciso (as quantidades e os nomes dos cartões mudam)
function marcarMapaDesatualizado() {
	universoDesenhado = false;										// As galáxias do Universo são desenhadas de novo
	mapaAtrasado = true;											// As telas da galáxia e do sistema também (variável do lista.js)
	// O armazenamento pode estar bloqueado
	try {
		dadosAoAbrir = localStorage.getItem(CHAVE);					// Os dados novos são os "de agora": voltar à página pelo cache não precisa recarregar
	} catch (erro) {
		// Nada a fazer: no pior caso, a página recarrega ao voltar
	}
}

// Função que mostra o lugar atual com os dados novos (depois de renomear, por exemplo): a barra, a lista e, se estiver à vista, o mapa
function atualizarDepoisDeMudar() {
	marcarMapaDesatualizado();										// O mapa precisa ser redesenhado
	encerrarTransicao();											// Termina um zoom em andamento, se houver
	// A galáxia e o sistema mostrados são lidos de novo (o nome pode ter mudado); se um deles sumiu (apagado em outra aba), mostra o que a URL ainda pede
	const galaxiaNova = galaxiaMostrada ? galaxiaPorId(galaxiaMostrada.id) : null;	// A galáxia mostrada, como está salva agora
	const sistemaNovo = (galaxiaNova && sistemaMostrado) ? sistemaPorId(galaxiaNova.id, sistemaMostrado.id) : null;	// O sistema mostrado, como está salvo agora
	if ((cenaAtual !== "universo" && !galaxiaNova) || (cenaAtual === "sistema" && !sistemaNovo)) {
		mostrarTelaDaUrl(false);									// Algo sumiu: a URL é limpa até onde ainda vale
		return;														// Nada mais a fazer
	}
	if (galaxiaNova) galaxiaMostrada = galaxiaNova;					// Galáxia com os dados de agora (variável do galaxia.js)
	if (sistemaNovo) sistemaMostrado = sistemaNovo;					// Sistema com os dados de agora (variável do sistema.js)
	if (mapaVisivel()) redesenharMapa();							// Mapa à vista: redesenha já (escondido, espera aparecer)
	aplicarCena(cenaAtual);											// Barra, título da aba, giros e órbitas
	atualizarLista(cenaAtual, galaxiaMostrada, sistemaMostrado, true);	// A lista é refeita no mesmo lugar (função do lista.js)
	if (mapaVisivel()) reposicionarCartoes();						// Os cartões dos nomes medem de novo
}

// Função que sobe um nível depois de apagar o lugar mostrado (a galáxia ou o sistema): a entrada do histórico do lugar apagado não deve levar de volta a ele
function subirDepoisDeApagar() {
	marcarMapaDesatualizado();										// O mapa precisa ser redesenhado
	encerrarTransicao();											// Termina um zoom em andamento, se houver
	// Se o lugar foi aberto por um toque, a entrada anterior do histórico é o nível de cima: basta voltar nela (o evento popstate mostra o nível de cima)
	if (history.state && history.state.interno) {
		history.back();												// Volta (o lugar apagado fica só no "avançar", e abri-lo de novo leva ao nível de cima)
		return;														// Nada mais a fazer aqui
	}
	// O lugar foi aberto direto pela URL: troca a entrada dele pela do nível de cima
	const url = lerUrl();											// O que a URL pedia
	if (url.sistema) history.replaceState({ galaxia: url.galaxia }, "", montarUrl(url.galaxia, null));	// Sistema apagado: fica a galáxia
	else history.replaceState({}, "", montarUrl(null, null));		// Galáxia apagada: fica o Universo
	mostrarTelaDaUrl(false);										// Mostra o nível de cima, sem zoom
}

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

// Se a página voltou do "cache de ida e volta" do navegador (por exemplo, ao voltar da anotação ou do backup), só recarrega se os dados mudaram; sem mudança, a tela volta na hora, do jeito que estava
window.addEventListener("pageshow", function (evento) {			// Evento disparado quando a página é mostrada
	if (!evento.persisted) return;									// Página aberta agora: já está em dia
	// Página vinda do cache com dados diferentes: recarrega para ler os dados novos
	if (localStorage.getItem(CHAVE) !== dadosAoAbrir) {
		// Depois de apagar uma anotação, a tela velha ainda mostraria o planeta apagado: ela é escondida até a página nova ficar pronta (a página nova nasce escondida e se mostra sozinha, como em toda abertura)
		if (desenhaPlanetaApagado()) document.documentElement.classList.add("carregando");	// Esconde a página velha (o mesmo esconderijo do início da página)
		location.reload();												// Recarrega para ler os dados novos
		return;															// Nada mais a fazer
	}
	acertarDesfazer(chaveDaLista);									// O aviso "Desfazer" some se já não vale (a pessoa passou por outra tela; função do desfazer.js)
	// Dados iguais: só as Recentes podem ter mudado (a anotação aberta entra no topo delas), então a lista é refeita no mesmo lugar
	atualizarLista(cenaAtual, galaxiaMostrada, sistemaMostrado, true);	// Refaz a lista (função do lista.js)
});

/* ---------- Início ---------- */
// Abre a página: desenha o Universo (só com o mapa à vista) e mostra o lugar que a URL pede (sem zoom)
acertarFormatoDoMapa();												// O celular pode ter girado enquanto os scripts carregavam, antes de alguém escutar o giro (função do espiral.js)
if (mapaVisivel()) desenharUniversoSePreciso();						// Mapa à vista: desenha as galáxias do Universo agora
else mapaAtrasado = true;											// Modo Lista: o mapa espera aparecer (a lista abre bem mais rápido)
atualizarBotaoAnimacoes();											// Mostra o estado inicial do botão de animações
mostrarTelaDaUrl(false);											// Mostra a tela da URL, sem zoom
document.documentElement.classList.remove("carregando");			// A tela certa já está escolhida: tira o esconderijo do index.html