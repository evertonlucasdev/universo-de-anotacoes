/* Giro lento das galáxias: no Universo, os braços e as estrelinhas de cada miniatura giram devagar em volta do núcleo; na tela da galáxia, a galáxia grande gira junto com os sistemas que estão sobre os braços. Cada galáxia tem um só ângulo, usado nas duas telas (usa util.js, espiral.js, fundo.js, sistemas.js e cartoes-galaxia.js; quem liga e desliga é o navegacao.js) */

/* ---------- Constantes ---------- */
const GG_PERIODO_MINIMO = 9000;											// Volta completa da galáxia mais rápida, em segundos (5 minutos)
const GG_PERIODO_MAXIMO = 600;											// Volta completa da galáxia mais lenta, em segundos (10 minutos)
const GG_INTERVALO = 100;												// No Universo, tempo mínimo entre duas atualizações, em milissegundos (o giro é tão lento que 10 por segundo já parece contínuo; na tela da galáxia atualiza a cada quadro, pois ali a imagem é grande)

/* ---------- Estado ---------- */
const registrosDeGiro = new Map();										// Um registro por galáxia (id, ângulo e velocidade); o mesmo ângulo vale para a miniatura e para a galáxia grande
let miniaturasDoGiro = [];												// Miniaturas do Universo: o registro da galáxia e o grupo do desenho que gira
let galaxiaGrandeDoGiro = null;											// Galáxia grande mostrada agora: registro, jeito, geometria e os sistemas (grupo e ponto de origem de cada um)
let sistemaEmFocoNoGiro = false;										// Verdadeiro enquanto o mouse ou o teclado está num sistema ou no cartão dele (o giro espera, para os dois ficarem parados e o clique acertar)
let quadroGiro = null;													// Pedido de quadro em andamento (null se o giro está parado)
let ultimaAtualizacaoGiro = 0;											// Hora da última atualização do giro (0 se acabou de começar)

/* ---------- Registro de cada galáxia ---------- */
// Função que devolve o registro de giro da galáxia (e o cria na primeira vez): o ritmo vem do id, então é sempre o mesmo para a mesma galáxia
function registroDoGiro(id) {
	// Se ainda não existe, cria
	if (!registrosDeGiro.has(id)) {
		const p = parametrosDaGalaxia(id);					// "Jeito" da galáxia (função do espiral.js)
		const sorteio = criarSorteador(p.semente + 9090);	// Sorteador só para o ritmo do giro (não mexe nos sorteios do desenho)
		for (let i = 0; i < 3; i++) { sorteio(); }			// Descarta os primeiros números (os primeiros de uma sequência parecem muito com a semente)
		const periodo = GG_PERIODO_MINIMO + sorteio() * (GG_PERIODO_MAXIMO - GG_PERIODO_MINIMO);	// Segundos que esta galáxia leva para dar uma volta
		registrosDeGiro.set(id, { id: id, graus: 0, velocidade: -p.sentido * 360 / periodo });		// Começa em 0 grau; o giro é contrário ao enrolar dos braços (assim as pontas ficam para trás, como numa galáxia de verdade)
	}
	return registrosDeGiro.get(id);										// Devolve o registro
}

/* ---------- Miniaturas do Universo ---------- */
// Função que prepara o giro das miniaturas recém-desenhadas: separa num grupo só o que gira (faixas dos braços e estrelinhas) e mostra o ângulo atual de cada galáxia
function prepararGiroDasGalaxias() {
	miniaturasDoGiro = [];												// Esquece as miniaturas antigas (as galáxias foram desenhadas de novo)
	// Para cada galáxia desenhada no Universo
	document.querySelectorAll("#camada-galaxias a.galaxia-mini").forEach(function (link) {
		const id = link.getAttribute("data-galaxia-id");				// Id da galáxia
		const disco = link.querySelector(".corpo > g");					// Disco da espiral (grupo já inclinado pelo espiral.js)
		if (!disco) return;												// Sem disco, não há o que girar
		// Só gira o que não é redondo: as faixas dos braços (<path>) e o grupo das estrelinhas (<g>); o brilho e o núcleo são círculos e ficam parados
		const partes = Array.from(disco.children).filter(function (elemento) {
			return elemento.localName === "path" || elemento.localName === "g";	// Guarda só faixas e o grupo de estrelinhas
		});
		if (partes.length === 0) return;								// Nada para girar nesta galáxia
		const grupo = elementoSvg("g", { class: "giro-lento" });		// Grupo novo, que vai girar (a origem dele é o centro do disco)
		disco.insertBefore(grupo, partes[0]);							// Põe o grupo no lugar da primeira faixa: acima do brilho e abaixo do núcleo
		partes.forEach(function (elemento) { grupo.appendChild(elemento); });	// Move as faixas e as estrelinhas para dentro do grupo
		const miniatura = { registro: registroDoGiro(id), grupo: grupo };	// Liga o grupo ao registro da galáxia
		miniaturasDoGiro.push(miniatura);								// Guarda
		aplicarGiroDaMiniatura(miniatura);								// Mostra o ângulo atual (se a galáxia já girou antes, ela reaparece de onde estava)
	});
}

// Função que põe no grupo da miniatura o ângulo do registro
function aplicarGiroDaMiniatura(miniatura) {
	miniatura.grupo.setAttribute("transform", `rotate(${miniatura.registro.graus.toFixed(2)})`);	// Gira em volta do centro do disco (o ponto 0, 0 do grupo)
}

/* ---------- Galáxia grande ---------- */
// Função que multiplica duas matrizes 2 x 2, escritas como [a, b, c, d] (linha de cima: a, b; linha de baixo: c, d)
function produtoDeMatrizes(x, y) {
	return [x[0] * y[0] + x[1] * y[2], x[0] * y[1] + x[1] * y[3], x[2] * y[0] + x[3] * y[2], x[2] * y[1] + x[3] * y[3]];	// Linha vezes coluna
}

// Função que dá a matriz do giro da galáxia grande: gira o disco no plano da própria galáxia (onde ela é redonda), mesmo ela aparecendo inclinada e achatada na tela
// A galáxia grande foi desenhada como: girar pelo "giro" da tela, achatar na vertical e só então desenhar o disco; então: desfaz tudo isso, gira o disco e refaz
function matrizDoGiro(p, graus) {
	const tela = p.giro * Math.PI / 180;								// Rotação da galáxia na tela, em radianos
	const disco = graus * Math.PI / 180;								// Ângulo do giro, em radianos
	const k = p.achatamentoGrande;										// Achatamento da galáxia grande
	const girar = function (a) { return [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a)]; };	// Matriz de rotação de um ângulo
	let m = girar(-tela);												// 1º: desfaz a rotação da tela
	m = produtoDeMatrizes([1, 0, 0, 1 / k], m);							// 2º: desfaz o achatamento (volta ao disco redondo)
	m = produtoDeMatrizes(girar(disco), m);								// 3º: gira o disco redondo
	m = produtoDeMatrizes([1, 0, 0, k], m);								// 4º: achata de novo
	return produtoDeMatrizes(girar(tela), m);							// 5º: gira de novo pela rotação da tela
}

// Função que leva um ponto do mapa da galáxia (onde um sistema ficaria sem giro) para onde ele está agora, com a galáxia girada
function girarPontoDaGalaxia(id, ponto) {
	const p = parametrosDaGalaxia(id);									// "Jeito" da galáxia
	const geo = geometriaDaGalaxia(p);									// Centro e tamanho da galáxia grande
	const m = matrizDoGiro(p, registroDoGiro(id).graus);				// Matriz do giro de agora
	const dx = ponto.x - geo.cx;										// Distância horizontal até o centro
	const dy = ponto.y - geo.cy;										// Distância vertical até o centro
	return { x: geo.cx + m[0] * dx + m[1] * dy, y: geo.cy + m[2] * dx + m[3] * dy };	// Ponto girado em volta do centro
}

// Função que prepara o giro da galáxia grande recém-mostrada: guarda onde cada sistema fica sem giro e mostra o ângulo atual
function prepararGiroDaGalaxiaGrande(galaxia) {
	const p = parametrosDaGalaxia(galaxia.id);							// "Jeito" da galáxia
	const geo = geometriaDaGalaxia(p);									// Centro e tamanho da galáxia grande
	const sistemas = [];												// Lista dos sistemas: o grupo de posição e o ponto original
	// Cada filho da camada é o grupo de posição de um sistema, com transform="translate(x y)" (desenhado pelo sistemas.js)
	Array.from(camadaSistemas.children).forEach(function (grupo) {
		const partes = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/.exec(grupo.getAttribute("transform") || "");	// Lê os dois números do translate
		if (!partes) return;											// Sem translate: não é um sistema
		const link = grupo.querySelector("a.sistema");					// Link do sistema (traz o id dele)
		sistemas.push({ grupo: grupo, x: Number(partes[1]), y: Number(partes[2]), id: link ? link.getAttribute("data-sistema-id") : null, xAtual: undefined, yAtual: undefined });	// Guarda o grupo, o ponto original, o id e (depois) o ponto de agora, que os cartões fixos leem
	});
	galaxiaGrandeDoGiro = { registro: registroDoGiro(galaxia.id), p: p, geo: geo, sistemas: sistemas };	// Guarda tudo
	canvasGalaxia.style.transformOrigin = `${(geo.cx / formatoDoMapa.largura * 100).toFixed(3)}% ${(geo.cy / formatoDoMapa.altura * 100).toFixed(3)}%`;	// O canvas gira em volta do centro da galáxia (o canvas cobre o mapa todo)
	sistemaEmFocoNoGiro = false;										// Recomeça sem nenhum sistema em foco
	aplicarGiroDaGalaxiaGrande();										// Mostra o ângulo atual
}

// Função que mostra a galáxia grande e os sistemas no ângulo do registro: o canvas ganha uma matriz e cada sistema muda de lugar (sem girar, para continuar em pé)
function aplicarGiroDaGalaxiaGrande() {
	const g = galaxiaGrandeDoGiro;										// Galáxia grande de agora
	if (!g) return;														// Nenhuma: nada a fazer
	const m = matrizDoGiro(g.p, g.registro.graus);						// Matriz do giro de agora
	// No ângulo zero deixa o canvas sem transformação; nos outros, aplica a matriz (CSS: matrix(a, b, c, d, 0, 0), com b e c trocados em relação à nossa [a, b, c, d])
	canvasGalaxia.style.transform = g.registro.graus === 0 ? "" : `matrix(${m[0].toFixed(6)}, ${m[2].toFixed(6)}, ${m[1].toFixed(6)}, ${m[3].toFixed(6)}, 0, 0)`;	// Aplica a matriz ao canvas (ou tira a transformação, no ângulo zero)
	// Para cada sistema, calcula o ponto girado e move o grupo de posição para lá
	g.sistemas.forEach(function (s) {
		const dx = s.x - g.geo.cx;										// Distância horizontal até o centro
		const dy = s.y - g.geo.cy;										// Distância vertical até o centro
		s.xAtual = g.geo.cx + m[0] * dx + m[1] * dy;					// Ponto de agora do sistema, na horizontal (os cartões fixos leem este número)
		s.yAtual = g.geo.cy + m[2] * dx + m[3] * dy;					// Ponto de agora do sistema, na vertical
		s.grupo.setAttribute("transform", `translate(${s.xAtual.toFixed(2)} ${s.yAtual.toFixed(2)})`);	// Move o sistema para o novo ponto
	});
	atualizarCartoesDaGalaxia();										// Os cartões fixos e as retas acompanham os sistemas (função do cartoes-galaxia.js)
}

/* ---------- Giro ---------- */
// Função chamada a cada quadro: avança o ângulo e mostra (no Universo, só de tempos em tempos; na tela da galáxia, a cada quadro)
function avancarGiro(agora) {
	quadroGiro = requestAnimationFrame(avancarGiro);					// Já pede o próximo quadro
	const naGalaxia = !cenaGalaxia.hidden;								// Verdadeiro se a tela da galáxia está à mostra (variável do navegacao.js)
	if (!naGalaxia && agora - ultimaAtualizacaoGiro < GG_INTERVALO) return;	// No Universo ainda é cedo para atualizar: espera
	const passo = ultimaAtualizacaoGiro ? Math.min(1, (agora - ultimaAtualizacaoGiro) / 1000) : 0;	// Segundos desde a última atualização (no máximo 1, para não dar saltos; a primeira não avança)
	ultimaAtualizacaoGiro = agora;										// Guarda a hora desta atualização
	// No Universo: todas as miniaturas avançam
	if (!cenaUniverso.hidden) {
		miniaturasDoGiro.forEach(function (miniatura) {
			miniatura.registro.graus = (miniatura.registro.graus + miniatura.registro.velocidade * passo) % 360;	// Avança o ângulo (e o mantém entre -360 e 360)
			aplicarGiroDaMiniatura(miniatura);							// Mostra o novo ângulo
		});
	}
	// Na tela da galáxia: só a galáxia grande avança, e só se nenhum sistema está em foco
	if (naGalaxia && galaxiaGrandeDoGiro && !sistemaEmFocoNoGiro) {
		const registro = galaxiaGrandeDoGiro.registro;					// Registro da galáxia mostrada
		registro.graus = (registro.graus + registro.velocidade * passo) % 360;	// Avança o ângulo
		aplicarGiroDaGalaxiaGrande();									// Mostra o novo ângulo (canvas e sistemas)
	}
}

// Função que liga ou desliga o giro: gira só se as animações estão ligadas, a aba está à vista, não há zoom em andamento e o Universo ou a galáxia estão à mostra; também deixa a tela em dia com o ângulo de cada galáxia
function controlarGiroDasGalaxias() {
	miniaturasDoGiro.forEach(aplicarGiroDaMiniatura);					// Em dia: as miniaturas mostram o ângulo atual (a galáxia pode ter girado enquanto o Universo estava escondido)
	aplicarGiroDaGalaxiaGrande();										// Em dia: a galáxia grande também
	if (cenaGalaxia.hidden) sistemaEmFocoNoGiro = false;				// Fora da tela da galáxia nenhum sistema está em foco (variável do navegacao.js)
	const emZoom = document.body.classList.contains("em-transicao");	// Verdadeiro durante um zoom (nele tudo fica parado, para as duas telas coincidirem)
	const naTela = !cenaUniverso.hidden || !cenaGalaxia.hidden;			// Verdadeiro se o Universo ou a galáxia está à mostra
	const girar = animacoesLigadas && !document.hidden && !emZoom && naTela && (miniaturasDoGiro.length > 0 || galaxiaGrandeDoGiro !== null);	// Verdadeiro se deve girar (variáveis do navegacao.js)
	// Se deve girar e ainda não gira, começa
	if (girar && quadroGiro === null) {
		ultimaAtualizacaoGiro = 0;										// A primeira atualização não avança o ângulo
		quadroGiro = requestAnimationFrame(avancarGiro);				// Pede o primeiro quadro
	}
	// Se não deve girar e ainda gira, para (tudo fica onde está)
	if (!girar && quadroGiro !== null) {
		cancelAnimationFrame(quadroGiro);								// Cancela o próximo quadro
		quadroGiro = null;												// Anota que parou
	}
}
document.addEventListener("visibilitychange", controlarGiroDasGalaxias);	// Ao trocar de aba, para ou retoma o giro (não gasta processador à toa)

/* ---------- Sistema em foco: o giro espera ---------- */
// Mouse ou teclado chegou num sistema ou no cartão dele: o giro espera (assim os dois ficam parados e o clique acerta)
function aoEntrarNoSistemaDoGiro(evento) {
	if (evento.target.closest("[data-sistema-id]")) sistemaEmFocoNoGiro = true;	// Liga a espera (o sistema e o cartão dele têm o atributo data-sistema-id)
}

// Mouse ou teclado saiu de um sistema ou do cartão dele: o giro volta (a menos que só tenha passado do sistema para o cartão dele, ou o contrário, ou de uma parte do sistema para outra)
function aoSairDoSistemaDoGiro(evento) {
	const alvo = evento.target.closest("[data-sistema-id]");			// Sistema ou cartão que ficou para trás (ou null)
	if (!alvo) return;													// Não era um sistema nem um cartão: ignora
	const destino = evento.relatedTarget instanceof Element ? evento.relatedTarget.closest("[data-sistema-id]") : null;	// Sistema ou cartão para onde o mouse (ou o foco) foi (ou null)
	if (destino && destino.getAttribute("data-sistema-id") === alvo.getAttribute("data-sistema-id")) return;	// Continua no mesmo sistema (ou no cartão dele): mantém a espera
	sistemaEmFocoNoGiro = false;										// Saiu de verdade: o giro volta
}

// Os mesmos ouvintes nas duas camadas (camadaSistemas vem do sistemas.js e camadaCartoesGalaxia, do cartoes-galaxia.js)
[camadaSistemas, camadaCartoesGalaxia].forEach(function (camada) {
	camada.addEventListener("pointerover", aoEntrarNoSistemaDoGiro);	// Mouse entrou
	camada.addEventListener("pointerout", aoSairDoSistemaDoGiro);		// Mouse saiu
	camada.addEventListener("focusin", aoEntrarNoSistemaDoGiro);		// Teclado chegou
	camada.addEventListener("focusout", aoSairDoSistemaDoGiro);			// Teclado saiu
});