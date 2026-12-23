/* Galáxias em espiral: parâmetros de cada galáxia, miniatura (SVG), geometria da versão grande e posições dos sistemas nos braços (usa util.js) */

/* ---------- Constantes ---------- */
const CORES_HALO = ["#7fa8ff", "#b48cff", "#ff9ec7"];	// Cor do brilho em volta da galáxia: azul, violeta e rosa
const LADO_MAIOR_DO_MAPA = 1600;							// Lado maior do mapa, em unidades (a largura, com a tela deitada; a altura, com a tela em pé)
const LADO_MENOR_DO_MAPA = 1000;							// Lado menor do mapa
const INICIO_BRACO = 0.12;								// Onde os braços começam na miniatura (fração do raio; o núcleo cobre o começo)
const INICIO_BRACO_GRANDE = 0.03;						// Onde os braços começam na galáxia grande (quase no centro: eles nascem do núcleo)
const MARGEM_X = 50;									// Folga mínima nas laterais da galáxia grande
const MARGEM_Y = 40;									// Folga mínima em cima e embaixo da galáxia grande
const SISTEMAS_POR_BRACO = 8;							// Quantos sistemas cabem em cada braço
const T_INICIAL = 0.3;									// Onde no braço fica o 1º sistema (0 = centro, 1 = ponta)
const T_PASSO = 0.09;									// Distância (ao longo do braço) entre um sistema e o próximo
const DISTANCIA_MINIMA = 75;							// Distância mínima, no mapa, entre dois sistemas (para as miniaturas não se sobreporem)
const SISTEMAS_EM_PE = 12;								// Com a tela em pé, quantos sistemas o mapa da galáxia mostra (mais que isso, os cartões com os nomes não cabem num celular; o resto fica na lista)
const T_FINAL_EM_PE = 0.93;								// Com a tela em pé, onde no braço fica o último sistema: os sistemas se espalham pelo braço todo, para sobrar lugar para os cartões

/* ---------- Formato do mapa ---------- */
// Celular ou tablet em pé: o mapa inteiro gira para caber na tela sem rolar de lado (a mesma condição do app.css; em tela larga, com a lista ao lado, o mapa é sempre deitado)
const telaEmPe = window.matchMedia("(max-width: 839px) and (orientation: portrait)");
const formatoDoMapa = { emPe: false, largura: LADO_MAIOR_DO_MAPA, altura: LADO_MENOR_DO_MAPA };	// Formato de agora: em pé (1000 x 1600) ou deitado (1600 x 1000); todas as contas do mapa leem daqui

// Função que acerta o formato do mapa com a posição da tela; devolve verdadeiro se ele mudou (quem chama redesenha as telas: tudo o que estava desenhado era para o outro formato)
function acertarFormatoDoMapa() {
	if (telaEmPe.matches === formatoDoMapa.emPe) return false;				// Continua no mesmo formato
	formatoDoMapa.emPe = telaEmPe.matches;									// Anota o formato novo
	formatoDoMapa.largura = formatoDoMapa.emPe ? LADO_MENOR_DO_MAPA : LADO_MAIOR_DO_MAPA;	// Largura do mapa
	formatoDoMapa.altura = formatoDoMapa.emPe ? LADO_MAIOR_DO_MAPA : LADO_MENOR_DO_MAPA;	// Altura do mapa
	// Os três desenhos do palco usam o mesmo sistema de coordenadas
	document.querySelectorAll("#universo, #mapa, #mapa-sistema").forEach(function (svg) {
		svg.setAttribute("viewBox", `0 0 ${formatoDoMapa.largura} ${formatoDoMapa.altura}`);	// Medidas do desenho
	});
	return true;															// O formato mudou
}
acertarFormatoDoMapa();														// Ao abrir a página, já vale o formato certo (o index.html começa deitado)

/* ---------- Parâmetros ---------- */
// Função que sorteia o "jeito" de uma galáxia a partir do id dela (sempre o mesmo para o mesmo id)
function parametrosDaGalaxia(id) {
	const semente = numeroDoId(id);										// Número fixo calculado a partir do id
	const sorteio = criarSorteador(semente);							// Sorteador previsível desta galáxia
	const bracos = 2 + Math.floor(sorteio() * 2);						// Número de braços da espiral: 2 ou 3
	const voltas = 0.7 + sorteio() * 0.5;								// Quanto cada braço gira da borda ao centro (0,7 a 1,2 volta)
	const sentido = sorteio() < 0.5 ? 1 : -1;							// Direção do giro: horário (1) ou anti-horário (-1)
	const giro = sorteio() * 180 + (formatoDoMapa.emPe ? 90 : 0);		// Rotação da galáxia inteira, de 0 a 180 graus (com a tela em pé, a galáxia gira junto com o mapa: é o mesmo desenho, um quarto de volta adiante)
	const achatamento = 0.45 + sorteio() * 0.4;							// Quanto a galáxia é vista "de lado" (0,45 bem inclinada a 0,85 quase de frente)
	const tamanho = 0.85 + sorteio() * 0.3;								// Tamanho da miniatura (85% a 115% do raio médio)
	const achatamentoGrande = 0.7 + (achatamento - 0.45) * 0.75;		// Na versão grande a galáxia é vista mais "de frente" (0,7 a 1), para preencher a tela
	const corHalo = CORES_HALO[Math.floor(sorteio() * CORES_HALO.length)];	// Cor do brilho em volta, escolhida pelo sorteio
	// Devolve tudo junto; o sorteio continua a sequência para quem desenhar a miniatura em seguida
	return { semente, sorteio, bracos, voltas, sentido, giro, achatamento, achatamentoGrande, tamanho, corHalo };
}

/* ---------- Geometria dos braços ---------- */
// Função que dá um ponto de um braço, em coordenadas da galáxia (disco de raio 1, sem inclinação)
// t vai de 0 (perto do centro) a 1 (ponta do braço); "inicio" é a distância onde o braço começa (padrão: o da miniatura)
function pontoDoBraco(p, braco, t, inicio = INICIO_BRACO) {
	const distancia = inicio + (1 - inicio) * t;										// Distância ao centro cresce conforme t
	const angulo = p.sentido * ((braco / p.bracos) * 2 * Math.PI + 2 * Math.PI * p.voltas * t);	// Ângulo cresce junto: é isso que faz a espiral
	return { x: distancia * Math.cos(angulo), y: distancia * Math.sin(angulo), angulo: angulo, distancia: distancia };	// Posição e também ângulo e distância
}

// Função que calcula o tamanho e o centro da galáxia grande para ela caber inteira no mapa
function geometriaDaGalaxia(p) {
	const angulo = p.giro * Math.PI / 180;									// Rotação em radianos
	const c = Math.cos(angulo);												// Cosseno da rotação
	const s = Math.sin(angulo);												// Seno da rotação
	const k = p.achatamentoGrande;											// Achatamento da versão grande (para encurtar a conta)
	const meiaLargura = Math.sqrt(c * c + k * k * s * s);					// Meia-largura da galáxia (raio 1) depois de achatada e girada
	const meiaAltura = Math.sqrt(s * s + k * k * c * c);					// Meia-altura da galáxia (raio 1) depois de achatada e girada
	const folgaHalo = 1.12;													// O brilho em volta vai até 1,12 vez o raio
	const raioPelaLargura = (formatoDoMapa.largura / 2 - MARGEM_X) / (meiaLargura * folgaHalo);	// Maior raio que cabe na largura
	const raioPelaAltura = (formatoDoMapa.altura / 2 - MARGEM_Y) / (meiaAltura * folgaHalo);		// Maior raio que cabe na altura
	return { raio: Math.min(raioPelaLargura, raioPelaAltura), cx: formatoDoMapa.largura / 2, cy: formatoDoMapa.altura / 2 };	// Usa o menor dos dois e centraliza no mapa
}

// Função que leva um ponto das coordenadas da galáxia (disco de raio 1) para as coordenadas do mapa
function paraMapa(p, geo, x, y) {
	const angulo = p.giro * Math.PI / 180;									// Rotação em radianos
	const px = x * geo.raio;												// Aumenta para o tamanho real na horizontal
	const py = y * geo.raio * p.achatamentoGrande;							// Aumenta e achata na vertical
	return {
		x: geo.cx + px * Math.cos(angulo) - py * Math.sin(angulo),			// Gira e leva para o centro do mapa (horizontal)
		y: geo.cy + px * Math.sin(angulo) + py * Math.cos(angulo)			// Gira e leva para o centro do mapa (vertical)
	};
}

// Função que lista os pontos do mapa onde os sistemas ficam: sobre os braços, revezando entre eles
function posicoesDosSistemas(p, geo) {
	const sorteio = criarSorteador(p.semente + 12345);						// Sorteador só para as pequenas variações das posições
	const posicoes = [];													// Lista de pontos que será devolvida
	const ajustes = [0, 0.03, -0.03, 0.06, -0.06];							// Deslocamentos ao longo do braço que tentamos, se o ponto ideal ficar apertado
	// Com a tela em pé são menos sistemas, espalhados do começo à ponta de cada braço
	const passos = formatoDoMapa.emPe ? Math.ceil(SISTEMAS_EM_PE / p.bracos) : SISTEMAS_POR_BRACO;	// Quantos sistemas em cada braço
	const distanciaNoBraco = formatoDoMapa.emPe ? (T_FINAL_EM_PE - T_INICIAL) / (passos - 1) : T_PASSO;	// Distância entre um sistema e o próximo do mesmo braço
	// Vai do centro para a ponta: cada passo coloca um sistema em cada braço
	for (let passo = 0; passo < passos; passo++) {
		for (let braco = 0; braco < p.bracos; braco++) {
			const t = T_INICIAL + passo * distanciaNoBraco + (sorteio() - 0.5) * 0.03;	// Posição ao longo do braço, com uma pequena variação
			const lado = (sorteio() - 0.5) * 0.06;							// Pequeno desvio para dentro ou para fora do braço
			// Tenta o ponto ideal e, se ele ficar perto demais de outro sistema, tenta um pouco mais para dentro ou para fora
			for (const ajuste of ajustes) {
				const base = pontoDoBraco(p, braco, t + ajuste, INICIO_BRACO_GRANDE);	// Ponto do braço (da galáxia grande) nessa posição
				const distancia = base.distancia + lado;					// Distância ao centro já com o desvio
				const ponto = paraMapa(p, geo, distancia * Math.cos(base.angulo), distancia * Math.sin(base.angulo));	// Converte para o mapa
				const x = Math.round(ponto.x);								// Posição horizontal (número inteiro)
				const y = Math.round(ponto.y);								// Posição vertical (número inteiro)
				const livre = posicoes.every(q => Math.hypot(q.x - x, q.y - y) >= DISTANCIA_MINIMA);	// Verdadeiro se está longe o bastante de todos os outros
				// Se está livre, guarda o ponto e passa para o próximo braço
				if (livre) {
					posicoes.push({ x: x, y: y });							// Guarda o ponto
					break;													// Não precisa tentar os outros ajustes
				}
			}
		}
	}
	return posicoes;														// Devolve a lista (o i-ésimo sistema usa o i-ésimo ponto)
}

/* ---------- Miniatura (SVG) ---------- */
// Função que monta o disco da miniatura: brilho, braços de estrelas e núcleo (sem o nome e sem o link)
function criarDiscoMiniatura(p, raio, idHalo, idNucleo) {
	const sorteio = p.sorteio;											// Continua a sequência de sorteios desta galáxia

	// Disco: gira e achata para dar a ideia de inclinação
	const disco = elementoSvg("g", { transform: `rotate(${p.giro.toFixed(1)}) scale(1 ${p.achatamento.toFixed(2)})` });	// Gira e achata tudo o que estiver dentro

	// Brilho em volta, atrás de tudo
	disco.appendChild(elementoSvg("circle", { r: (raio * 1.15).toFixed(1), fill: `url(#${idHalo})` }));	// Halo suave na cor sorteada

	// Braços da espiral: uma faixa suave por baixo e estrelinhas espalhadas ao longo de cada braço
	const estrelas = elementoSvg("g");									// Grupo que guarda todas as estrelinhas
	const pontosPorBraco = 64;											// Quantas estrelinhas em cada braço
	for (let braco = 0; braco < p.bracos; braco++) {
		let caminho = "";												// Texto do traçado da faixa suave deste braço
		for (let i = 0; i <= pontosPorBraco; i++) {
			const t = i / pontosPorBraco;								// Posição ao longo do braço: 0 (centro) a 1 (borda)
			const ponto = pontoDoBraco(p, braco, t);					// Ponto do braço (disco de raio 1)
			const x = raio * ponto.x;									// Posição horizontal no braço, em unidades do mapa
			const y = raio * ponto.y;									// Posição vertical no braço, em unidades do mapa
			caminho += (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1) + " ";	// Acrescenta o ponto ao traçado da faixa
			if (i === 0) continue;										// No centro não há estrelinha (o núcleo cobre)
			const espalha = (sorteio() + sorteio() + sorteio() - 1.5) * (4 + 11 * t);	// Afasta a estrelinha do braço (mais solta na borda)
			const direcao = ponto.angulo + Math.PI / 2;					// Direção perpendicular ao braço
			const vermelho = Math.round(255 - 85 * t);					// Cor: do quente no centro...
			const verde = Math.round(228 - 23 * t);						// ...ao azulado na borda
			const azul = Math.round(180 + 75 * t);						// (os três números formam a cor)
			estrelas.appendChild(elementoSvg("circle", {
				cx: (x + espalha * Math.cos(direcao)).toFixed(1),		// Posição horizontal da estrelinha
				cy: (y + espalha * Math.sin(direcao)).toFixed(1),		// Posição vertical da estrelinha
				r: (0.7 + sorteio() * 1.5).toFixed(1),					// Tamanho da estrelinha
				fill: `rgb(${vermelho} ${verde} ${azul})`,				// Cor da estrelinha
				"fill-opacity": ((0.35 + sorteio() * 0.55) * (1 - 0.4 * t)).toFixed(2)	// Brilho da estrelinha (mais fraca na borda)
			}));
		}
		// Faixa suave por baixo das estrelinhas, que dá corpo ao braço
		disco.appendChild(elementoSvg("path", { d: caminho, fill: "none", stroke: p.corHalo, "stroke-opacity": "0.16", "stroke-width": (raio * 0.14).toFixed(1), "stroke-linecap": "round", "stroke-linejoin": "round" }));	// Traçado grosso e quase transparente
	}

	// Estrelinhas soltas no disco, fora dos braços
	for (let i = 0; i < 36; i++) {
		const distancia = raio * Math.sqrt(sorteio());					// Distância ao centro (a raiz espalha por igual pela área)
		const angulo = sorteio() * 2 * Math.PI;							// Direção sorteada
		estrelas.appendChild(elementoSvg("circle", {
			cx: (distancia * Math.cos(angulo)).toFixed(1),				// Posição horizontal
			cy: (distancia * Math.sin(angulo)).toFixed(1),				// Posição vertical
			r: (0.5 + sorteio() * 0.9).toFixed(1),						// Tamanho pequeno
			fill: "#cfe0ff",											// Branco azulado
			"fill-opacity": (0.15 + sorteio() * 0.3).toFixed(2)			// Bem fraca
		}));
	}
	disco.appendChild(estrelas);										// Coloca as estrelinhas por cima das faixas

	// Núcleo: bolha quente no centro e um ponto branco bem brilhante
	disco.appendChild(elementoSvg("circle", { r: (raio * 0.34).toFixed(1), fill: `url(#${idNucleo})` }));	// Núcleo com degradê
	disco.appendChild(elementoSvg("circle", { r: (raio * 0.07).toFixed(1), fill: "#fff" }));				// Centro branco

	return disco;														// Devolve o disco pronto
}