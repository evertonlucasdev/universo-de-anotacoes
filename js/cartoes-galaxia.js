/* Cartões fixos da tela da galáxia: um cartão com o nome e a quantidade de anotações de cada sistema, ligado a ele por uma reta fina; os cartões e as retas acompanham os sistemas (que giram com a galáxia) e procuram sempre um lugar que não cubra nenhum sistema nem outro cartão (usa util.js, cartoes.js, sistemas.js e giro-galaxias.js) */

/* ---------- Elementos e constantes ---------- */
const camadaCartoesGalaxia = document.querySelector("#cartoes-galaxia");	// <div> onde ficam os cartões e as retas da tela da galáxia
const CG_COMPRIMENTOS = [18, 34, 56, 84];								// Comprimentos da reta (em pixels, da borda do desenho do sistema até o cartão) que o cartão tenta, do mais curto ao mais longo
const CG_COMPRIMENTOS_NO_CELULAR = [18, 34, 56, 84, 120, 160];			// O mesmo no celular: sobra espaço em volta da galáxia (em cima e embaixo, em pé; dos lados, deitado), e as retas mais longas levam os cartões até lá
const CG_DIRECOES = 16;													// Em quantas direções, em volta do sistema, o cartão tenta se encaixar (a primeira é logo embaixo do sistema)
const CG_RAIO_DA_COROA = 11;											// Raio (em unidades da miniatura) da estrela com o brilho forte em volta, que nenhum cartão cobre
const CG_FOLGA_SISTEMA = 10;											// Distância mínima (em pixels) entre um cartão e o desenho de qualquer sistema
const CG_FOLGA_CARTOES = 8;												// Distância mínima (em pixels) entre dois cartões (o espaço que separa dois alvos de toque)
const CG_FOLGA_OBSTACULO = 8;											// Distância mínima (em pixels) entre um cartão e a barra do topo ou o aviso
const CG_MARGEM_PALCO = 6;												// Distância mínima (em pixels) entre um cartão e a borda do palco
const CG_TEMPO_DO_DESLIZE = 0.3;										// Tempo (em segundos) que o cartão leva para quase chegar a um lugar novo (quanto maior, mais suave)
const CG_INTERVALO_DA_REVISAO = 150;									// De quantos em quantos milissegundos os cartões conferem se ainda estão bem colocados
const CG_SISTEMAS_PARA_COMPACTAR = 13;									// A partir de quantos sistemas os cartões mostram só o nome (galáxia cheia: sobra mais espaço entre os sistemas)
const CG_AREA_POR_CARTAO = 22000;										// O mesmo quando o mapa é pequeno: com menos pixels quadrados que isto para cada sistema, os cartões também mostram só o nome
const CG_VARREDURAS = 4;												// Quantas vezes, no primeiro desenho, cada cartão reconsidera o seu lugar depois de todos terem escolhido
const CG_VANTAGEM_DO_LUGAR_ATUAL = 30;									// Quanto um lugar novo precisa ser melhor que o atual para o cartão trocar (evita idas e vindas)
const CG_LIMITE_DO_PROBLEMA = 1000;										// Custo a partir do qual o lugar atual de um cartão é considerado ruim (sobreposição ou reta atravessando outro cartão)
const CG_CUSTO_SISTEMA = 4000;											// Custo de o cartão cobrir o desenho de um sistema
const CG_CUSTO_CARTAO = 3000;											// Custo de o cartão ficar sobre outro cartão
const CG_CUSTO_OBSTACULO = 6000;										// Custo de o cartão ficar sobre a barra do topo ou o aviso (o maior de todos: ali ele não pode ser lido nem tocado)
const CG_CUSTO_FORA = 40;												// Custo, por pixel, de o cartão sair do palco
const CG_CUSTO_RETA_CARTAO = 1500;										// Custo de a reta atravessar outro cartão
const CG_CUSTO_RETA_SISTEMA = 300;										// Custo de a reta atravessar o desenho de outro sistema
const CG_CUSTO_RETA_RETA = 150;											// Custo de a reta cruzar outra reta
const CG_CUSTO_DIRECAO = 7;												// Custo de cada passo que o cartão se afasta de "logo embaixo do sistema"
const CG_CUSTO_COMPRIMENTO = 9;											// Custo de cada degrau a mais no comprimento da reta

/* ---------- Estado ---------- */
const retasDaGalaxia = elementoSvg("svg", { class: "retas-galaxia", "aria-hidden": "true" });	// <svg> que cobre a janela e guarda as retas (as medidas dele são pixels da janela)
let cartoesDaGalaxia = [];												// Um registro por sistema desenhado: o cartão, a reta, as medidas e o lugar escolhido
let medidaDoPalco = null;												// Última medida do palco e dos obstáculos: { esquerda, topo, ppu, largura, altura, x0, y0, x1, y1, obstaculos } (null: ainda não mediu)
let cartoesPrecisamEscolher = true;										// Verdadeiro quando todos os cartões precisam escolher o lugar do zero (cartões novos ou janela com outro tamanho)
let horaDaUltimaRevisao = 0;											// Hora da última conferência dos lugares dos cartões
let horaDoUltimoDesenho = 0;											// Hora do último desenho dos cartões (serve para medir o tempo do deslize)
let proximoARevisar = 0;												// Qual cartão confere, na próxima revisão, se existe um lugar bem melhor
let quadroDoDeslize = null;												// Pedido de quadro do deslize (null: nenhum pedido)

/* ---------- Geometria ---------- */
// Função que limita um número ao intervalo entre o mínimo e o máximo
function cgLimitar(valor, minimo, maximo) {
	return Math.min(maximo, Math.max(minimo, valor));					// Se passar do máximo vale o máximo; se ficar abaixo do mínimo vale o mínimo
}

// Função que diz se dois retângulos { x0, y0, x1, y1 } se cruzam, deixando uma folga entre eles
function cgSeCruzam(a, b, folga) {
	return a.x0 < b.x1 + folga && a.x1 > b.x0 - folga && a.y0 < b.y1 + folga && a.y1 > b.y0 - folga;	// Os dois intervalos (horizontal e vertical) se encontram
}

// Função que dá a distância de um ponto até um segmento de reta
function cgDistanciaAoSegmento(px, py, x1, y1, x2, y2) {
	const dx = x2 - x1;													// Tamanho do segmento na horizontal
	const dy = y2 - y1;													// Tamanho do segmento na vertical
	const comprimento2 = dx * dx + dy * dy;								// Comprimento do segmento ao quadrado
	const t = comprimento2 === 0 ? 0 : cgLimitar(((px - x1) * dx + (py - y1) * dy) / comprimento2, 0, 1);	// Em que ponto do segmento (de 0 a 1) está o mais próximo do ponto
	return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));			// Distância até esse ponto mais próximo
}

// Função que dá a coordenada horizontal de um ponto no "espaço da elipse" do sistema, onde a última órbita vira um círculo de raio 1 (desfaz a inclinação e divide pelo raio horizontal)
function cgElipseX(s, x, y) {
	return ((x - s.cx) * s.cos + (y - s.cy) * s.sen) / s.a;				// Distância até o centro, girada contra a inclinação e dividida pelo raio horizontal
}

// Função que dá a coordenada vertical do mesmo ponto no espaço da elipse
function cgElipseY(s, x, y) {
	return (-(x - s.cx) * s.sen + (y - s.cy) * s.cos) / s.b;			// Distância até o centro, girada contra a inclinação e dividida pelo raio vertical
}

// Função que diz se o quadrilátero de pontos A, B, C e D (no espaço da elipse, em volta da origem) toca o círculo de raio 1 que tem o centro na origem
function cgQuadrilateroToca(ax, ay, bx, by, cx, cy, dx, dy) {
	const s1 = ax * by - ay * bx;										// De que lado do lado AB fica a origem (o sinal diz)
	const s2 = bx * cy - by * cx;										// De que lado do lado BC fica a origem
	const s3 = cx * dy - cy * dx;										// De que lado do lado CD fica a origem
	const s4 = dx * ay - dy * ax;										// De que lado do lado DA fica a origem
	const positivo = s1 > 0 || s2 > 0 || s3 > 0 || s4 > 0;				// Verdadeiro se a origem está de um lado de algum lado do quadrilátero...
	const negativo = s1 < 0 || s2 < 0 || s3 < 0 || s4 < 0;				// ...e verdadeiro se está do outro lado de algum outro (os dois verdadeiros: a origem está fora)
	if (!(positivo && negativo)) return true;							// A origem está do mesmo lado de todos os lados: está dentro do quadrilátero, que então toca o círculo
	// A origem está fora: o quadrilátero toca o círculo se algum lado chega a menos de 1 da origem
	return cgDistanciaAoSegmento(0, 0, ax, ay, bx, by) < 1 || cgDistanciaAoSegmento(0, 0, bx, by, cx, cy) < 1 || cgDistanciaAoSegmento(0, 0, cx, cy, dx, dy) < 1 || cgDistanciaAoSegmento(0, 0, dx, dy, ax, ay) < 1;	// Algum dos quatro lados entra no círculo
}

// Função que diz se o retângulo { x0, y0, x1, y1 }, engordado pela folga, toca o desenho do sistema (o círculo da estrela ou a elipse da última órbita)
function cgToca(s, r, folga) {
	const x0 = r.x0 - folga;											// Lado esquerdo do retângulo engordado
	const y0 = r.y0 - folga;											// Lado de cima
	const x1 = r.x1 + folga;											// Lado direito
	const y1 = r.y1 + folga;											// Lado de baixo
	if (Math.hypot(cgLimitar(s.cx, x0, x1) - s.cx, cgLimitar(s.cy, y0, y1) - s.cy) < s.rc) return true;	// O ponto do retângulo mais perto do centro do sistema fica dentro do círculo da estrela
	return cgQuadrilateroToca(cgElipseX(s, x0, y0), cgElipseY(s, x0, y0), cgElipseX(s, x1, y0), cgElipseY(s, x1, y0), cgElipseX(s, x1, y1), cgElipseY(s, x1, y1), cgElipseX(s, x0, y1), cgElipseY(s, x0, y1));	// Leva os quatro cantos para o espaço da elipse e vê se o quadrilátero toca o círculo de raio 1
}

// Função que diz se o segmento (x1, y1)-(x2, y2) atravessa o desenho do sistema
function cgSegmentoToca(s, x1, y1, x2, y2) {
	if (cgDistanciaAoSegmento(s.cx, s.cy, x1, y1, x2, y2) < s.rc) return true;	// Passa pelo círculo da estrela
	return cgDistanciaAoSegmento(0, 0, cgElipseX(s, x1, y1), cgElipseY(s, x1, y1), cgElipseX(s, x2, y2), cgElipseY(s, x2, y2)) < 1;	// Passa pela elipse (a menos de 1 da origem, no espaço da elipse)
}

// Função que diz se o segmento (x1, y1)-(x2, y2) atravessa o retângulo, engordado pela folga
function cgSegmentoCruzaRetangulo(x1, y1, x2, y2, r, folga) {
	const dx = x2 - x1;													// Tamanho do segmento na horizontal
	const dy = y2 - y1;													// Tamanho do segmento na vertical
	const p = [-dx, dx, -dy, dy];										// Direção do segmento em relação a cada um dos quatro lados do retângulo
	const q = [x1 - (r.x0 - folga), (r.x1 + folga) - x1, y1 - (r.y0 - folga), (r.y1 + folga) - y1];	// Distância do início do segmento a cada lado
	let entra = 0;														// Parte do segmento (de 0 a 1) em que ele entra no retângulo
	let sai = 1;														// Parte do segmento em que ele sai do retângulo
	// Para cada lado do retângulo, reduz o pedaço do segmento que fica dentro
	for (let i = 0; i < 4; i++) {
		if (p[i] === 0) {
			if (q[i] < 0) return false;									// Segmento paralelo ao lado e do lado de fora: nunca entra
		} else {
			const t = q[i] / p[i];										// Ponto do segmento onde ele cruza a linha deste lado
			if (p[i] < 0) {
				if (t > sai) return false;								// Só entra depois de já ter saído: não atravessa
				if (t > entra) entra = t;								// Entra mais tarde do que se pensava
			} else {
				if (t < entra) return false;							// Sai antes de entrar: não atravessa
				if (t < sai) sai = t;									// Sai mais cedo do que se pensava
			}
		}
	}
	return true;														// Sobrou um pedaço do segmento dentro do retângulo
}

// Função que diz se dois segmentos se cruzam
function cgSegmentosSeCruzam(ax, ay, bx, by, cx, cy, dx, dy) {
	const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);			// De que lado do primeiro segmento fica o início do segundo
	const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);			// De que lado do primeiro segmento fica o fim do segundo
	const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);			// De que lado do segundo segmento fica o início do primeiro
	const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);			// De que lado do segundo segmento fica o fim do primeiro
	return d1 * d2 < 0 && d3 * d4 < 0;									// Cada segmento tem as pontas do outro em lados opostos: eles se cruzam
}

// Função que dá o retângulo do cartão do registro quando o centro dele está deslocado (dx, dy) do centro do sistema
function cgRetangulo(c, dx, dy) {
	const x = c.cx + dx;												// Centro do cartão (horizontal)
	const y = c.cy + dy;												// Centro do cartão (vertical)
	return { x0: x - c.w / 2, y0: y - c.h / 2, x1: x + c.w / 2, y1: y + c.h / 2 };	// Os quatro lados
}

// Função que dá o quanto o desenho do sistema se estende a partir do centro dele na direção (ux, uy), com (ux, uy) de tamanho 1: é até onde um cartão encostado nele (de frente para essa direção) começaria
function cgAlcance(c, ux, uy) {
	const lx = ux * c.cos + uy * c.sen;									// Direção no referencial da elipse (horizontal)
	const ly = -ux * c.sen + uy * c.cos;								// Direção no referencial da elipse (vertical)
	return Math.max(c.rc, Math.hypot(c.a * lx, c.b * ly));				// O maior entre o círculo da estrela e a elipse da última órbita
}

// Função que dá a distância do centro do sistema até a borda do desenho dele, seguindo a direção (ux, uy) de tamanho 1 (é onde a reta começa)
function cgBordaNaDirecao(c, ux, uy) {
	const lx = (ux * c.cos + uy * c.sen) / c.a;							// Direção no espaço da elipse (horizontal)
	const ly = (-ux * c.sen + uy * c.cos) / c.b;						// Direção no espaço da elipse (vertical)
	return Math.max(c.rc, 1 / Math.hypot(lx, ly));						// Onde a direção sai da elipse (ou do círculo da estrela, se este for maior)
}

// Função que dá o ponto onde o segmento do centro do sistema até o centro do cartão entra no retângulo do cartão
function cgEntradaNoRetangulo(cx, cy, px, py, r) {
	const dx = px - cx;													// Tamanho do segmento na horizontal
	const dy = py - cy;													// Tamanho do segmento na vertical
	let t = 0;															// Parte do segmento (de 0 a 1) em que ele entra no retângulo
	if (dx !== 0) t = Math.max(t, Math.min((r.x0 - cx) / dx, (r.x1 - cx) / dx));	// Quando entra na faixa horizontal do retângulo
	if (dy !== 0) t = Math.max(t, Math.min((r.y0 - cy) / dy, (r.y1 - cy) / dy));	// Quando entra na faixa vertical do retângulo
	t = Math.min(t, 1);													// No máximo no centro do cartão
	return { x: cx + dx * t, y: cy + dy * t };							// Ponto de entrada
}

/* ---------- Medidas ---------- */
// Função que mede o palco, os obstáculos fixos (barra do topo e aviso) e os cartões; os cartões precisam estar à mostra para terem tamanho
function cgMedir() {
	const palco = medirPalco();											// Onde o palco está na janela e quantos pixels vale cada unidade do mapa (função do cartoes.js)
	const ppu = palco.pixelPorUnidade;									// Pixels por unidade do mapa
	const obstaculos = [];												// Retângulos onde nenhum cartão deve ficar (em pixels do palco)
	// A barra do topo, a lista (em tela larga, ao lado do mapa) e o aviso ficam presos à janela, por cima dos cartões (um cartão perto da borda do palco poderia ficar debaixo deles)
	[document.querySelector("#barra"), document.querySelector("#lista"), avisoSistemas].forEach(function (elemento) {
		if (!elemento || elemento.hidden) return;						// Elemento que não existe ou está escondido: não atrapalha
		const caixa = elemento.getBoundingClientRect();					// Onde ele está na janela
		if (caixa.width === 0 || caixa.height === 0) return;			// Sem tamanho: não atrapalha
		obstaculos.push({ x0: caixa.left - palco.esquerda, y0: caixa.top - palco.topo, x1: caixa.right - palco.esquerda, y1: caixa.bottom - palco.topo });	// Guarda o retângulo em pixels do palco
	});
	medidaDoPalco = { esquerda: palco.esquerda, topo: palco.topo, ppu: ppu, largura: formatoDoMapa.largura * ppu, altura: formatoDoMapa.altura * ppu, obstaculos: obstaculos };	// Guarda as medidas (formatoDoMapa vem do espiral.js)
	// Até onde os cartões podem ir, em pixels do palco (função do cartoes.js)
	const area = areaDosCartoes(avisoSistemas);							// Parte da janela onde eles podem ficar
	medidaDoPalco.x0 = area.esquerda - palco.esquerda + CG_MARGEM_PALCO;	// Limite à esquerda, já com a margem
	medidaDoPalco.x1 = area.direita - palco.esquerda - CG_MARGEM_PALCO;	// Limite à direita
	medidaDoPalco.y0 = area.topo - palco.topo + CG_MARGEM_PALCO;		// Limite em cima
	medidaDoPalco.y1 = area.baixo - palco.topo - CG_MARGEM_PALCO;		// Limite embaixo
	// Galáxia cheia para o tamanho do mapa: o CSS deixa os cartões menores, só com o nome (antes de medir cada um)
	const areaPorCartao = medidaDoPalco.largura * medidaDoPalco.altura / Math.max(1, cartoesDaGalaxia.length);	// Quanto do mapa cabe a cada cartão
	camadaCartoesGalaxia.classList.toggle("compacta", cartoesDaGalaxia.length >= CG_SISTEMAS_PARA_COMPACTAR || areaPorCartao < CG_AREA_POR_CARTAO);	// Liga ou desliga a classe
	const escala = escalaDaMiniatura() * ppu;							// Pixels por unidade da miniatura (o sistema é desenhado ampliado, ver sistemas.js)
	// Cada cartão: o tamanho dele e o desenho do sistema, em pixels
	cartoesDaGalaxia.forEach(function (c) {
		c.w = c.cartao.offsetWidth;										// Largura do cartão
		c.h = c.cartao.offsetHeight;									// Altura do cartão
		const linhaDoNome = c.cartao.firstElementChild;					// Linha do nome dentro do cartão
		// Nome cortado com "…": a dica do cartão mostra o nome inteiro; nome inteiro à mostra: sem dica
		if (linhaDoNome.scrollWidth > linhaDoNome.clientWidth) c.cartao.setAttribute("title", c.link.getAttribute("data-nome"));	// Liga a dica com o nome inteiro
		else c.cartao.removeAttribute("title");							// Desliga a dica
		c.a = RAIOS_ORBITAS[Number(c.link.getAttribute("data-orbitas")) - 1] * escala;	// Raio horizontal da última órbita do sistema (RAIOS_ORBITAS vem do sistemas.js)
		c.b = c.a * ACHATAMENTO;										// Raio vertical da última órbita
		c.ang = Number(c.link.getAttribute("data-inclinacao")) * Math.PI / 180;	// Inclinação das órbitas, em radianos
		c.cos = Math.cos(c.ang);										// Cosseno da inclinação (usado nas contas da elipse)
		c.sen = Math.sin(c.ang);										// Seno da inclinação
		c.rc = CG_RAIO_DA_COROA * escala;								// Raio da estrela com o brilho forte
	});
}

// Função que lê, do giro-galaxias.js, onde cada sistema está agora e guarda o ponto, em pixels do palco, no registro do cartão; devolve falso se algum sistema ainda não tem posição
function cgLerPosicoes() {
	const giro = galaxiaGrandeDoGiro;									// Galáxia grande mostrada agora (variável do giro-galaxias.js)
	if (!giro) return false;											// Sem galáxia grande preparada: ainda não há posições
	let completo = true;												// Vira falso se algum sistema não for achado
	cartoesDaGalaxia.forEach(function (c, i) {
		let s = giro.sistemas[i];										// O sistema de mesma posição na lista (o caminho rápido: as duas listas seguem a ordem da camada)
		if (!s || s.id !== c.id) s = giro.sistemas.find(function (outro) { return outro.id === c.id; });	// Se a ordem não bate, procura pelo id
		if (!s || s.xAtual === undefined) { completo = false; return; }	// Sistema sem posição ainda: o cartão espera
		c.cx = s.xAtual * medidaDoPalco.ppu;							// Centro do sistema em pixels do palco (horizontal)
		c.cy = s.yAtual * medidaDoPalco.ppu;							// Centro do sistema em pixels do palco (vertical)
	});
	return completo;													// Verdadeiro se todos os sistemas têm posição
}

/* ---------- Escolha do lugar ---------- */
// Função que lista os lugares que um cartão tenta, do preferido (embaixo do sistema) ao menos preferido; cada lugar é { dx, dy, extra }: o deslocamento do centro do cartão em relação ao centro do sistema e o custo da preferência
function cgCandidatos(c) {
	const lista = [];													// Lugares possíveis
	const comprimentos = doisPaineis.matches ? CG_COMPRIMENTOS : CG_COMPRIMENTOS_NO_CELULAR;	// Comprimentos de reta (doisPaineis vem do lista.js: verdadeiro em tela larga)
	// Cada direção: 0 é "para baixo" e as seguintes se afastam dela, alternando um lado e o outro
	for (let i = 0; i < CG_DIRECOES; i++) {
		const passo = Math.ceil(i / 2);									// Quantos passos esta direção se afasta de "para baixo" (0, 1, 1, 2, 2, 3...)
		const lado = i % 2 === 1 ? 1 : -1;								// Para que lado o passo vai
		const angulo = Math.PI / 2 + lado * passo * 2 * Math.PI / CG_DIRECOES;	// Ângulo da direção (em pixels, o eixo vertical cresce para baixo)
		const ux = Math.cos(angulo);									// Direção (horizontal)
		const uy = Math.sin(angulo);									// Direção (vertical)
		const meio = Math.abs(ux) * c.w / 2 + Math.abs(uy) * c.h / 2;	// Quanto o cartão se estende, a partir do centro dele, nessa direção
		const alcance = cgAlcance(c, ux, uy);							// Até onde vai o desenho do sistema nessa direção
		// Cada comprimento de reta: do mais curto ao mais longo
		for (let g = 0; g < comprimentos.length; g++) {
			const distancia = alcance + comprimentos[g] + meio;			// Distância do centro do sistema ao centro do cartão
			const x = cgLimitar(c.cx + ux * distancia, medidaDoPalco.x0 + c.w / 2, medidaDoPalco.x1 - c.w / 2);	// Centro do cartão (horizontal), sem passar dos limites
			const y = cgLimitar(c.cy + uy * distancia, medidaDoPalco.y0 + c.h / 2, medidaDoPalco.y1 - c.h / 2);	// Centro do cartão (vertical), sem passar dos limites
			lista.push({ dx: x - c.cx, dy: y - c.cy, extra: CG_CUSTO_DIRECAO * passo + CG_CUSTO_COMPRIMENTO * g });	// Guarda o lugar e o quanto ele é menos preferido
		}
	}
	return lista;														// Devolve a lista
}

// Função que dá o custo de o cartão ficar com o centro deslocado (dx, dy) do centro do sistema: quanto maior, pior (sobreposições custam muito; retas atravessando outras coisas custam menos)
function cgCusto(c, dx, dy) {
	const r = cgRetangulo(c, dx, dy);									// Retângulo do cartão nesse lugar
	const palco = medidaDoPalco;										// Medidas do palco
	const fimX = c.cx + dx;												// Ponto onde a reta deste cartão termina (horizontal)
	const fimY = c.cy + dy;												// Ponto onde a reta deste cartão termina (vertical)
	let custo = CG_CUSTO_FORA * (Math.max(0, palco.x0 - r.x0) + Math.max(0, r.x1 - palco.x1) + Math.max(0, palco.y0 - r.y0) + Math.max(0, r.y1 - palco.y1));	// Começa com o quanto o cartão passa dos limites
	// Ficar sobre a barra do topo ou o aviso
	for (const o of palco.obstaculos) {
		if (cgSeCruzam(r, o, CG_FOLGA_OBSTACULO)) custo += CG_CUSTO_OBSTACULO;	// O cartão toca este obstáculo
	}
	// Cada sistema (inclusive o próprio): cobrir o desenho dele ou ter a reta atravessando o desenho dele
	for (const s of cartoesDaGalaxia) {
		if (cgToca(s, r, CG_FOLGA_SISTEMA)) custo += CG_CUSTO_SISTEMA;	// O cartão cobre o desenho do sistema
		if (s !== c && cgSegmentoToca(s, c.cx, c.cy, fimX, fimY)) custo += CG_CUSTO_RETA_SISTEMA;	// A reta deste cartão atravessa o desenho de outro sistema
	}
	// Os outros cartões (nos lugares que já escolheram) e as retas deles
	for (const o of cartoesDaGalaxia) {
		if (o === c || !o.alvo) continue;								// O próprio cartão não conta, nem quem ainda não escolheu o lugar
		const ro = cgRetangulo(o, o.alvo.dx, o.alvo.dy);				// Retângulo do outro cartão
		const ofimX = o.cx + o.alvo.dx;									// Ponto onde a reta do outro cartão termina (horizontal)
		const ofimY = o.cy + o.alvo.dy;									// Ponto onde a reta do outro cartão termina (vertical)
		if (cgSeCruzam(r, ro, CG_FOLGA_CARTOES)) custo += CG_CUSTO_CARTAO;	// Os dois cartões ficam um sobre o outro
		if (cgSegmentoCruzaRetangulo(c.cx, c.cy, fimX, fimY, ro, 2)) custo += CG_CUSTO_RETA_CARTAO;	// A reta deste cartão atravessa o outro cartão
		if (cgSegmentoCruzaRetangulo(o.cx, o.cy, ofimX, ofimY, r, 2)) custo += CG_CUSTO_RETA_CARTAO;	// A reta do outro cartão atravessa este cartão
		if (cgSegmentosSeCruzam(c.cx, c.cy, fimX, fimY, o.cx, o.cy, ofimX, ofimY)) custo += CG_CUSTO_RETA_RETA;	// As duas retas se cruzam
	}
	return custo;														// Devolve o custo
}

// Função que escolhe o melhor lugar para o cartão, sem mexer nele: devolve { dx, dy, extra, custo }, com o custo já somado ao da preferência
function cgEscolherLugar(c) {
	let melhor = null;													// Melhor lugar até agora
	// Testa cada lugar possível (em caso de empate, vale o primeiro, que é o mais preferido)
	cgCandidatos(c).forEach(function (candidato) {
		const total = cgCusto(c, candidato.dx, candidato.dy) + candidato.extra;	// Custo do lugar mais o da preferência
		if (!melhor || total < melhor.custo) melhor = { dx: candidato.dx, dy: candidato.dy, extra: candidato.extra, custo: total };	// Este é o melhor até agora
	});
	return melhor;														// Devolve o melhor
}

// Função que faz o cartão passar a mirar o lugar recebido (o deslize leva o cartão até lá aos poucos)
function cgAdotar(c, lugar) {
	c.alvo = { dx: lugar.dx, dy: lugar.dy };							// Novo lugar de destino
	c.extra = lugar.extra;												// Custo da preferência desse lugar
}

// Função que escolhe o lugar de todos os cartões do zero (cada um por vez, olhando os que já escolheram) e depois deixa cada um reconsiderar algumas vezes; os cartões já aparecem nos lugares escolhidos
function cgEscolherTudo() {
	cartoesDaGalaxia.forEach(function (c) { c.alvo = null; });			// Ninguém escolheu ainda
	cartoesDaGalaxia.forEach(function (c) { cgAdotar(c, cgEscolherLugar(c)); });	// Primeira rodada: cada cartão escolhe, olhando os que já escolheram
	// Rodadas seguintes: cada cartão confere se, com todos já colocados, existe um lugar melhor
	for (let rodada = 0; rodada < CG_VARREDURAS; rodada++) {
		let mudou = false;												// Verdadeiro se algum cartão trocou de lugar nesta rodada
		cartoesDaGalaxia.forEach(function (c) {
			const atual = cgCusto(c, c.alvo.dx, c.alvo.dy) + c.extra;	// Custo do lugar atual
			const melhor = cgEscolherLugar(c);							// Melhor lugar possível agora
			if (melhor.custo + 0.001 < atual) { cgAdotar(c, melhor); mudou = true; }	// Achou um lugar melhor: troca
		});
		if (!mudou) break;												// Ninguém mudou: está estável
	}
	// Os cartões já aparecem no lugar escolhido, sem deslizar
	cartoesDaGalaxia.forEach(function (c) {
		c.atual = { dx: c.alvo.dx, dy: c.alvo.dy };						// O cartão começa no lugar de destino
	});
}

// Função chamada de tempos em tempos: os cartões com problema (sobre outra coisa) escolhem outro lugar e, a cada vez, um cartão confere se há um lugar bem melhor que o atual (os sistemas se movem, então o que era bom pode piorar)
function cgRevisar() {
	// Cartões com problema trocam de lugar assim que possível
	cartoesDaGalaxia.forEach(function (c) {
		const custo = cgCusto(c, c.alvo.dx, c.alvo.dy);					// Custo do lugar atual (sem a preferência)
		if (custo < CG_LIMITE_DO_PROBLEMA) return;						// Está bem colocado
		const melhor = cgEscolherLugar(c);								// Melhor lugar possível agora
		if (melhor.custo < custo + c.extra) cgAdotar(c, melhor);		// Achou algo melhor: troca
	});
	// No celular, um cartão bem colocado fica onde está: mudar de lugar sem precisar só atrapalha quem vai tocar nele
	if (!doisPaineis.matches) return;
	// Um cartão por revisão (em rodízio) confere se existe um lugar bem melhor, mesmo sem problema
	const c = cartoesDaGalaxia[proximoARevisar % cartoesDaGalaxia.length];	// Cartão da vez
	proximoARevisar++;													// Na próxima revisão é a vez do seguinte
	const atual = cgCusto(c, c.alvo.dx, c.alvo.dy) + c.extra;			// Custo do lugar atual
	const melhor = cgEscolherLugar(c);									// Melhor lugar possível agora
	if (melhor.custo + CG_VANTAGEM_DO_LUGAR_ATUAL < atual) cgAdotar(c, melhor);	// Só troca se o lugar novo for bem melhor (assim os cartões não ficam indo e vindo)
}

/* ---------- Desenho ---------- */
// Função que põe cada cartão e cada reta no lugar (deslizando o cartão em direção ao lugar escolhido); devolve verdadeiro se algum cartão ainda está deslizando
function cgDesenhar(agora) {
	if (!medidaDoPalco || cartoesPrecisamEscolher) return false;		// Sem medidas ou sem lugares escolhidos (por exemplo, os cartões acabaram de ser refeitos): não há o que desenhar
	const passo = horaDoUltimoDesenho ? Math.min(0.1, (agora - horaDoUltimoDesenho) / 1000) : 0;	// Segundos desde o último desenho (no máximo 0,1, para não dar saltos)
	horaDoUltimoDesenho = agora;										// Guarda a hora deste desenho
	const fracao = animacoesLigadas ? 1 - Math.exp(-passo / CG_TEMPO_DO_DESLIZE) : 1;	// Que fração do caminho o cartão anda agora (com as animações desligadas, vai direto; animacoesLigadas vem do navegacao.js)
	let deslizando = false;												// Verdadeiro se algum cartão ainda não chegou
	const palco = medidaDoPalco;										// Medidas do palco
	// Cada cartão: avança, posiciona e liga ao sistema pela reta
	cartoesDaGalaxia.forEach(function (c) {
		c.atual.dx += (c.alvo.dx - c.atual.dx) * fracao;				// Avança na direção do destino (horizontal)
		c.atual.dy += (c.alvo.dy - c.atual.dy) * fracao;				// Avança na direção do destino (vertical)
		// Chegou (a menos de um quarto de pixel): fica exatamente no destino
		if (Math.abs(c.alvo.dx - c.atual.dx) < 0.25 && Math.abs(c.alvo.dy - c.atual.dy) < 0.25) {
			c.atual.dx = c.alvo.dx;										// Para no destino (horizontal)
			c.atual.dy = c.alvo.dy;										// Para no destino (vertical)
		} else {
			deslizando = true;											// Ainda falta caminho
		}
		const r = cgRetangulo(c, c.atual.dx, c.atual.dy);				// Retângulo do cartão agora (em pixels do palco)
		const posicao = `translate(${Math.round(palco.esquerda + r.x0)}px, ${Math.round(palco.topo + r.y0)}px)`;	// Posição do canto do cartão, em pixels da janela
		if (c.posicao !== posicao) {
			c.cartao.style.transform = posicao;							// Leva o cartão até lá (só mexe no estilo se mudou)
			c.posicao = posicao;										// Guarda a posição escrita
		}
		// A reta vai da borda do desenho do sistema até o ponto onde ela entra no cartão
		const centroX = (r.x0 + r.x1) / 2;								// Centro do cartão (horizontal)
		const centroY = (r.y0 + r.y1) / 2;								// Centro do cartão (vertical)
		const entrada = cgEntradaNoRetangulo(c.cx, c.cy, centroX, centroY, r);	// Ponto onde a reta chega ao cartão
		const dx = entrada.x - c.cx;									// Tamanho da reta (do centro do sistema até o cartão) na horizontal
		const dy = entrada.y - c.cy;									// Tamanho da reta na vertical
		const comprimento = Math.hypot(dx, dy);							// Tamanho total, a partir do centro do sistema
		const inicio = comprimento > 0 ? cgBordaNaDirecao(c, dx / comprimento, dy / comprimento) + 2 : 0;	// A que distância do centro a reta começa (logo depois da borda do desenho do sistema)
		// Sem espaço para a reta (o cartão está colado no sistema): esconde
		if (comprimento - inicio < 3) {
			c.reta.style.visibility = "hidden";							// Esconde a reta
		} else {
			c.reta.style.visibility = "";								// Mostra a reta
			c.reta.setAttribute("x1", (palco.esquerda + c.cx + dx / comprimento * inicio).toFixed(1));	// Início da reta (horizontal)
			c.reta.setAttribute("y1", (palco.topo + c.cy + dy / comprimento * inicio).toFixed(1));	// Início da reta (vertical)
			c.reta.setAttribute("x2", (palco.esquerda + entrada.x).toFixed(1));	// Fim da reta (horizontal)
			c.reta.setAttribute("y2", (palco.topo + entrada.y).toFixed(1));	// Fim da reta (vertical)
		}
	});
	return deslizando;													// Devolve se ainda há cartão deslizando
}

// Função que pede os quadros necessários para os cartões terminarem de deslizar (o giro também desenha, mas pode estar parado, por exemplo com o mouse sobre um sistema)
function cgAgendarDeslize() {
	if (quadroDoDeslize !== null) return;								// Já há um pedido
	quadroDoDeslize = requestAnimationFrame(function (agora) {
		quadroDoDeslize = null;											// O pedido foi atendido
		if (textosGalaxia.hidden) return;								// A tela da galáxia saiu de cena: não há o que deslizar (textosGalaxia vem do navegacao.js)
		if (cgDesenhar(agora)) cgAgendarDeslize();						// Desenha e, se ainda falta caminho, pede o próximo quadro
	});
}

/* ---------- Funções chamadas pelos outros arquivos ---------- */
// Função que cria, para cada sistema desenhado, o cartão e a reta que o liga a ele (chamada pelo sistemas.js depois de desenhar os sistemas)
function montarCartoesDaGalaxia() {
	cartoesDaGalaxia = [];												// Esquece os cartões antigos
	medidaDoPalco = null;												// As medidas antigas não valem mais
	cartoesPrecisamEscolher = true;										// Os cartões novos escolhem o lugar do zero
	proximoARevisar = 0;												// A revisão recomeça do primeiro cartão
	retasDaGalaxia.replaceChildren();									// Limpa as retas
	camadaCartoesGalaxia.replaceChildren(retasDaGalaxia);				// Esvazia a camada e coloca nela o <svg> das retas (os cartões entram depois, por cima delas)
	// Cada sistema desenhado ganha um cartão e uma reta
	camadaSistemas.querySelectorAll("a.sistema").forEach(function (link) {
		const id = link.getAttribute("data-sistema-id");				// Id do sistema
		const nome = link.getAttribute("data-nome");					// Nome do sistema
		const quantidade = Number(link.getAttribute("data-quantidade"));	// Quantas anotações o sistema tem
		const cartao = criarCartao(nome, textoDaQuantidade(quantidade, "Nenhuma anotação", "1 anotação", "anotações"));	// Cartão com o nome e a quantidade (funções do cartoes.js)
		cartao.classList.add("clicavel");								// O CSS deixa este cartão receber o mouse (mãozinha)
		cartao.setAttribute("data-sistema-id", id);						// Guarda qual sistema o cartão abre (o navegacao.js lê)
		const reta = elementoSvg("line", { class: "reta" });			// Reta que liga o cartão ao sistema (as medidas são escritas a cada desenho)
		retasDaGalaxia.appendChild(reta);								// Coloca a reta no <svg>
		camadaCartoesGalaxia.appendChild(cartao);						// Coloca o cartão na camada
		cartoesDaGalaxia.push({ id: id, link: link, cartao: cartao, reta: reta, w: 0, h: 0, cx: 0, cy: 0, a: 1, b: 1, ang: 0, cos: 1, sen: 0, rc: 0, alvo: null, atual: { dx: 0, dy: 0 }, extra: 0, posicao: "" });	// Guarda tudo (as medidas e o lugar são preenchidos quando a tela da galáxia aparece)
	});
}

// Função chamada a cada quadro do giro e sempre que a tela da galáxia aparece: põe os cartões e as retas nos lugares certos para a posição de agora dos sistemas
function atualizarCartoesDaGalaxia() {
	if (cartoesDaGalaxia.length === 0) return;							// Sem cartões: nada a fazer
	if (textosGalaxia.hidden) return;									// A tela da galáxia está escondida: os cartões não têm tamanho e ninguém os vê (textosGalaxia vem do navegacao.js)
	if (!medidaDoPalco) cgMedir();										// Primeira vez (ou janela com outro tamanho): mede o palco e os cartões
	if (!cgLerPosicoes()) return;										// Ainda sem a posição dos sistemas: espera
	// Primeiro desenho: todos escolhem o lugar
	if (cartoesPrecisamEscolher) {
		cgEscolherTudo();												// Escolhe o lugar de cada cartão
		cartoesPrecisamEscolher = false;								// Já escolheram
		horaDaUltimaRevisao = performance.now();						// A primeira revisão só vem daqui a pouco
		horaDoUltimoDesenho = 0;										// O primeiro desenho não desliza
	}
	const agora = performance.now();									// Hora de agora
	// De tempos em tempos, confere se os cartões ainda estão bem colocados
	if (agora - horaDaUltimaRevisao >= CG_INTERVALO_DA_REVISAO) {
		horaDaUltimaRevisao = agora;									// Guarda a hora desta revisão
		cgRevisar();													// Revisa
	}
	if (cgDesenhar(agora)) cgAgendarDeslize();							// Desenha e, se algum cartão ainda desliza, garante os quadros que faltam
}

// Função que acerta os cartões quando a janela muda de tamanho: mede e escolhe tudo de novo
function reposicionarCartoesDaGalaxia() {
	if (cartoesDaGalaxia.length === 0) return;							// Sem cartões: nada a fazer
	medidaDoPalco = null;												// As medidas antigas não valem mais
	cartoesPrecisamEscolher = true;										// Todos escolhem o lugar de novo
	atualizarCartoesDaGalaxia();										// Mede e escolhe agora (se a tela da galáxia estiver à mostra; senão, na próxima vez que ela aparecer)
}

/* ---------- Destaque: o sistema, o cartão e a reta se acendem juntos ---------- */
// Função que acende (ou apaga) o sistema, o cartão e a reta de um sistema ao mesmo tempo
function destacarSistema(id, ligado) {
	const c = cartoesDaGalaxia.find(function (item) { return item.id === id; });	// Registro do sistema
	if (!c) return;														// Sistema que não está desenhado: nada a fazer
	c.link.classList.toggle("em-destaque", ligado);						// O sistema brilha mais (o CSS usa a classe)
	c.cartao.classList.toggle("em-destaque", ligado);					// O cartão fica mais claro
	c.reta.classList.toggle("em-destaque", ligado);						// A reta fica mais forte
}

// Mouse ou teclado entrou no sistema ou no cartão dele: os três se destacam juntos
function aoEntrarNoSistemaOuCartao(evento) {
	const alvo = evento.target.closest("[data-sistema-id]");			// Sistema ou cartão sob o mouse (ou null)
	if (alvo) destacarSistema(alvo.getAttribute("data-sistema-id"), true);	// Liga o destaque
}

// Mouse ou teclado saiu do sistema ou do cartão dele: tira o destaque (a menos que só tenha passado do sistema para o cartão dele, ou o contrário)
function aoSairDoSistemaOuCartao(evento) {
	const alvo = evento.target.closest("[data-sistema-id]");			// Sistema ou cartão que ficou para trás (ou null)
	if (!alvo) return;													// Não era um sistema nem um cartão: ignora
	const id = alvo.getAttribute("data-sistema-id");					// Qual sistema era
	const destino = evento.relatedTarget instanceof Element ? evento.relatedTarget.closest("[data-sistema-id]") : null;	// Sistema ou cartão para onde o mouse (ou o foco) foi (ou null)
	if (destino && destino.getAttribute("data-sistema-id") === id) return;	// Continua no mesmo sistema (ou no cartão dele): mantém o destaque
	destacarSistema(id, false);											// Saiu de verdade: desliga o destaque
}

// Os mesmos ouvintes nas duas camadas (a dos sistemas e a dos cartões)
[camadaSistemas, camadaCartoesGalaxia].forEach(function (camada) {
	camada.addEventListener("pointerover", aoEntrarNoSistemaOuCartao);	// Mouse entrou
	camada.addEventListener("pointerout", aoSairDoSistemaOuCartao);		// Mouse saiu
	camada.addEventListener("focusin", aoEntrarNoSistemaOuCartao);		// Teclado chegou
	camada.addEventListener("focusout", aoSairDoSistemaOuCartao);		// Teclado saiu
});