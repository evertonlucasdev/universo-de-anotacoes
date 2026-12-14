/* A estrela central do sistema, desenhada por script (sem arquivo de imagem): uma esfera que brilha por conta própria, com granulação (as "células" de convecção, claras no meio e escuras nas bordas), centro mais claro e borda mais escura. A cor vem da cor da estrela do sistema. Usa util.js e as funções de ruído do planetas.js */

/* ---------- Constantes ---------- */
const ES_PIXELS_POR_UNIDADE = 2;										// Pixels da imagem por unidade do mapa
const ES_LADO_MINIMO = 160;												// Menor lado de imagem, em pixels
const ES_LADO_MAXIMO = 320;												// Maior lado de imagem, em pixels
const ES_ESCALA_DAS_CELULAS = 13;										// Quantas células cabem num raio da estrela (mais = granulação mais fina)

/* ---------- Células de convecção ---------- */
// Função que acha, para um ponto (x, y, z), as distâncias até o centro da célula mais próxima (f1) e da segunda mais próxima (f2), e um número de 0 a 1 que identifica a célula mais próxima (ruído "celular", de Worley). Onde f2 - f1 é pequeno, o ponto está na borda entre duas células
function esCelulas(x, y, z, semente, saida) {
	const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);	// Cubo da grade onde o ponto está
	let f1 = 9, f2 = 9, quem = 0;										// Menor e segunda menor distância (ao quadrado) e a célula mais próxima
	// Olha o cubo do ponto e os 26 vizinhos: cada cubo tem um ponto sorteado, que é o centro da sua célula
	for (let dz = -1; dz <= 1; dz++) {
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const cx = ix + dx, cy = iy + dy, cz = iz + dz;			// Cubo vizinho atual
				let h = Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791) ^ semente;	// Número que identifica o cubo (mais a semente da estrela)
				h = Math.imul(h ^ (h >>> 15), 2246822507);				// Mistura os bits (1)
				h = Math.imul(h ^ (h >>> 13), 3266489909);				// Mistura os bits (2)
				h ^= h >>> 16;											// Mistura os bits (3)
				const px = cx + (h & 1023) / 1023;						// Centro da célula: posição x dentro do cubo
				const py = cy + ((h >>> 10) & 1023) / 1023;				// Centro da célula: posição y dentro do cubo
				const pz = cz + ((h >>> 20) & 1023) / 1023;				// Centro da célula: posição z dentro do cubo
				const d = (px - x) * (px - x) + (py - y) * (py - y) + (pz - z) * (pz - z);	// Distância ao quadrado até o centro
				if (d < f1) { f2 = f1; f1 = d; quem = h; }				// É a mais próxima até agora: a antiga passa a ser a segunda
				else if (d < f2) { f2 = d; }							// É a segunda mais próxima até agora
			}
		}
	}
	saida.f1 = Math.sqrt(f1);											// Distância até o centro da célula mais próxima
	saida.f2 = Math.sqrt(f2);											// Distância até o centro da segunda mais próxima
	saida.quem = (quem >>> 0) / 4294967296;								// Identificação da célula (0 a 1): cada uma tem um brilho próprio
}

/* ---------- Textura ---------- */
// Função que pinta a estrela inteira num canvas e devolve o endereço da imagem (data URL). A cor de cada ponto vem de um "brilho" que junta o escurecimento da borda, a granulação e manchas largas; quanto menos brilho, mais a cor escurece e fica saturada, e quanto mais brilho, mais ela vai para o branco
function esGerarTextura(cor, id, lado) {
	const sorteio = criarSorteador(plSemente("estrela-" + id));			// Sorteador sempre igual para o mesmo sistema
	for (let i = 0; i < 3; i++) { sorteio(); }							// Descarta os primeiros números
	const ruido = plCriarRuido(Math.floor(sorteio() * 4294967296));		// Ruído exclusivo desta estrela (manchas largas)
	const semente = Math.floor(sorteio() * 4294967296) | 0;				// Semente das células
	const giro = sorteio() * 2 * Math.PI;								// Giro da estrela em volta do eixo (muda a posição das células)
	const cosG = Math.cos(giro), senG = Math.sin(giro);					// Seno e cosseno do giro
	const rgb = hexParaRgb(cor).map(function (v) { return v / 255; });	// Cor da estrela, de 0 a 1
	const canvas = document.createElement("canvas");					// Tela de desenho fora da página
	canvas.width = lado; canvas.height = lado;							// Quadrada
	const pincel = canvas.getContext("2d");								// Pincel
	const imagem = pincel.createImageData(lado, lado);					// Pontos da imagem, que preenchemos um a um
	const dados = imagem.data;											// Vermelho, verde, azul e opacidade de cada ponto
	const raioEmPixels = lado / 2 - 1;									// Raio da estrela em pixels (sobra um pixel de borda)
	const centro = lado / 2;											// Centro da imagem
	const celula = { f1: 0, f2: 0, quem: 0 };							// Resultado das células (reaproveitado a cada ponto)
	// Para cada linha e cada coluna da imagem
	for (let j = 0; j < lado; j++) {
		const dy = (j + 0.5 - centro) / raioEmPixels;					// Altura do ponto em raios da estrela
		for (let i = 0; i < lado; i++) {
			const dx = (i + 0.5 - centro) / raioEmPixels;				// Posição lateral em raios da estrela
			const d = Math.sqrt(dx * dx + dy * dy);						// Distância até o centro
			if (d > 1 + 1.5 / raioEmPixels) { continue; }				// Fora da estrela: fica transparente
			const nx = d > 1 ? dx / d : dx, ny = d > 1 ? dy / d : dy;	// Componentes laterais da normal (presas ao disco nas bordas)
			const nz = d > 1 ? 0 : Math.sqrt(1 - d * d);				// Quanto a superfície aponta para quem olha
			const px = nx * cosG + nz * senG, py = ny, pz = -nx * senG + nz * cosG;	// Ponto na estrela depois do giro
			// Escurecimento da borda: no centro vemos camadas mais quentes; na borda, camadas mais frias
			const borda = 0.36 + 0.64 * Math.pow(nz, 0.7);				// De 1 no centro a 0,36 na borda
			// Granulação: células claras separadas por linhas escuras
			esCelulas(px * ES_ESCALA_DAS_CELULAS, py * ES_ESCALA_DAS_CELULAS, pz * ES_ESCALA_DAS_CELULAS, semente, celula);	// Acha a célula do ponto
			const linha = plSuave(0, 0.5, celula.f2 - celula.f1);		// 0 na borda entre células e 1 no meio delas (transição larga: sem contornos duros)
			const granulo = 0.76 + 0.24 * linha;						// Brilho da granulação (as linhas ficam só um pouco mais escuras)
			const brilhoDaCelula = 0.86 + 0.28 * celula.quem;			// Cada célula tem um brilho um pouco diferente
			const fino = 1 + 0.45 * plFbm(ruido, px * 11 + 11, py * 11, pz * 11, 3);	// Grãos ainda mais finos, sem forma de célula (suavizam a granulação)
			// Manchas largas: regiões um pouco mais claras e mais escuras
			const manchas = 0.88 + 0.5 * plFbm(ruido, px * 2.6 + 5, py * 2.6, pz * 2.6, 3);	// Variação lenta de brilho
			const brilho = borda * granulo * brilhoDaCelula * fino * manchas * 1.3;	// Brilho final (de 0 a uns 1,2)
			// Cor: escurece e satura nas sombras (cada canal elevado a uma potência), e vai para o branco no brilho forte
			const expoente = 1 + 2.4 * Math.max(0, 1 - brilho);			// Quanto mais escuro, maior o expoente (a cor fica mais intensa e escura)
			const luz = 0.3 + 0.7 * Math.min(1, brilho);				// Quanto a cor é iluminada (mais escuro, menos luz)
			const quente = Math.max(0, Math.min(1, (brilho - 0.9) * 3));	// Quanto o ponto está "em brasa" (vai para o branco)
			const k = (j * lado + i) * 4;								// Posição do ponto na lista de números
			dados[k] = 255 * (Math.pow(rgb[0], expoente) * luz * (1 - quente) + quente);	// Vermelho
			dados[k + 1] = 255 * (Math.pow(rgb[1], expoente) * luz * (1 - quente) + quente);	// Verde
			dados[k + 2] = 255 * (Math.pow(rgb[2], expoente) * luz * (1 - quente) + quente);	// Azul
			dados[k + 3] = Math.round(255 * Math.min(1, Math.max(0, (1 - d) * raioEmPixels + 0.5)));	// Opacidade: borda suave de um pixel (sem serrilhado)
		}
	}
	pincel.putImageData(imagem, 0, 0);									// Põe os pontos no canvas
	return canvas.toDataURL("image/png");								// Devolve o endereço da imagem pronta
}

/* ---------- Montagem ---------- */
// Função que cria a imagem da estrela. Devolve { imagem, pintar }: imagem é o elemento <image> (centrado em 0, 0) para pôr no grupo da estrela; pintar gera a textura (leva algumas dezenas de milissegundos, por isso é chamada à parte, na fila de pintura) e a mostra; "ladoPedido" (opcional) é o lado da imagem em pixels
function criarEstrelaSvg(id, cor, raio, ladoPedido) {
	const lado = ladoPedido || Math.min(ES_LADO_MAXIMO, Math.max(ES_LADO_MINIMO, Math.round(2 * raio * ES_PIXELS_POR_UNIDADE)));	// Lado da imagem em pixels: o pedido por quem chama (a miniatura da galáxia usa uma imagem pequena) ou, sem pedido, o que combina com o tamanho da estrela
	const imagem = elementoSvg("image", { class: "textura", x: plN(-raio), y: plN(-raio), width: plN(2 * raio), height: plN(2 * raio), "pointer-events": "none", "aria-hidden": "true" });	// <image> que ainda não tem endereço
	const chave = `estrela|${id}|${cor}|${lado}`;						// Identifica esta textura no cache (o mesmo dos planetas)
	// Põe o endereço na imagem e a mostra
	const mostrar = function (endereco) {
		imagem.setAttribute("href", endereco);							// Endereço da imagem gerada
		imagem.classList.add("pronta");									// O CSS faz a imagem aparecer devagar
	};
	if (plCache.has(chave)) { mostrar(plCache.get(chave)); }			// Já foi gerada antes: aparece na hora
	// Função que gera a textura (se ainda não existe) e a mostra
	const pintar = function () {
		if (imagem.classList.contains("pronta")) { return; }			// Já está pintada
		const endereco = esGerarTextura(cor, id, lado);					// Pinta a estrela (leva algumas dezenas de milissegundos)
		plGuardarNoCache(chave, endereco);								// Guarda para as próximas vezes
		mostrar(endereco);												// Mostra
	};
	return { imagem: imagem, pintar: pintar };							// Devolve a estrela montada
}