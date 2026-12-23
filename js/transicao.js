/* Zoom entre duas telas vizinhas (Universo e Galáxia, ou Galáxia e Sistema): calcula os quadros-chave da animação e toca (usa a Web Animations API, o element.animate) */

/* ---------- Constantes ---------- */
const DURACAO_ZOOM = 450;								// Duração do zoom, em milissegundos (curto: ele mostra de onde a tela saiu, sem fazer a pessoa esperar)
const CURVA_ZOOM = "cubic-bezier(0.4, 0, 0.2, 1)";		// Ritmo: sai rápido e desacelera no fim
const QUADROS_ZOOM = 18;								// Quantos quadros-chave a animação tem (mais quadros deixam o zoom mais fiel à curva exata)
const ZOOM_DO_FUNDO = 1.6;								// Quanto o fundo da tela de fora cresce durante o zoom (1,6 vez)
const ZOOM_DA_NEVOA = 2.4;								// Quanto os raios de poeira crescem durante o zoom (2,4 vezes)
const ZOOM_DA_POEIRA = 4.5;								// Quanto os grãozinhos crescem durante o zoom (4,5 vezes): como crescem mais que o resto, dão a sensação de profundidade

/* ---------- Auxiliares ---------- */
// Função que dá 0 até "inicio", 1 a partir de "fim" e uma curva suave no meio
function passoSuave(inicio, fim, x) {
	const t = Math.min(1, Math.max(0, (x - inicio) / (fim - inicio)));	// Posição de x entre início e fim, travada de 0 a 1
	return t * t * (3 - 2 * t);											// Curva que começa e termina devagar
}

// Função que monta o texto do transform de uma tela: leva a origem da tela para (tx, ty), em unidades do mapa, e aumenta pela escala
function transformacaoDaTela(tx, ty, escala) {
	const x = (tx / formatoDoMapa.largura * 100).toFixed(4);						// Deslocamento horizontal em % da largura da tela
	const y = (ty / formatoDoMapa.altura * 100).toFixed(4);						// Deslocamento vertical em % da altura da tela
	return `translate(${x}%, ${y}%) scale(${escala.toFixed(5)})`;		// Texto do transform (a origem da tela é o canto superior esquerdo)
}

/* ---------- Quadros-chave ---------- */
// Função que calcula os quadros-chave de todas as camadas do zoom
// "Fora" é a tela de nível mais alto (a que mostra a miniatura) e "dentro" é a tela de nível mais baixo (a que mostra o objeto grande)
// S = quantas vezes a miniatura cresce; P = onde a miniatura está na tela de fora; C = onde o centro do objeto grande fica na tela de dentro; entrando = true no zoom para dentro
// Em todos os cálculos, "t" é o quanto já entramos: 0 = tela de fora e 1 = tela de dentro (no zoom para fora o tempo corre ao contrário)
function calcularQuadros(S, P, C, entrando) {
	const quadros = { fora: [], dentro: [], fundoFora: [], fundoDentro: [], nevoa: [], poeira: [], textosFora: [], textosDentro: [] };	// Uma lista de quadros por camada
	for (let i = 0; i <= QUADROS_ZOOM; i++) {	// Para cada quadro-chave
		const f = i / QUADROS_ZOOM;										// Momento da animação (0 a 1), no sentido em que ela toca
		const t = entrando ? f : 1 - f;									// Quanto já entramos na galáxia
		const escalaU = Math.pow(S, t);									// Escala da tela de fora: cresce de forma exponencial, que é o que dá a sensação de zoom constante
		const avanco = S > 1.001 ? (escalaU - 1) / (S - 1) : t;			// Quanto da viagem da miniatura até o centro já foi feito (0 a 1)
		const focoX = P.x + (C.x - P.x) * avanco;						// Onde a miniatura está agora, na horizontal (vai de P até o centro C)
		const focoY = P.y + (C.y - P.y) * avanco;						// Onde a miniatura está agora, na vertical
		const escalaG = escalaU / S;									// Escala da tela de dentro: vai de 1/S (do tamanho da miniatura) até 1
		const opacidadeU = 1 - passoSuave(0.35, 0.9, t);				// A tela de fora some na segunda metade do zoom
		const opacidadeG = passoSuave(0.25, 0.75, t);					// A tela de dentro aparece no meio do zoom
		quadros.fora.push({ offset: f, transform: transformacaoDaTela(focoX - escalaU * P.x, focoY - escalaU * P.y, escalaU), opacity: opacidadeU });	// Tela de fora: cresce em volta da miniatura clicada
		quadros.dentro.push({ offset: f, transform: transformacaoDaTela(focoX - escalaG * C.x, focoY - escalaG * C.y, escalaG), opacity: opacidadeG });	// Tela de dentro: nasce do tamanho da miniatura e cresce até ocupar o palco
		quadros.fundoFora.push({ offset: f, transform: `scale(${Math.pow(ZOOM_DO_FUNDO, t).toFixed(5)})`, opacity: opacidadeU });	// Fundo da tela de fora: cresce um pouco e some
		quadros.fundoDentro.push({ offset: f, opacity: opacidadeG });	// Fundo da tela de dentro: só aparece (sem escala, para a borda do canvas nunca ficar à mostra)
		quadros.nevoa.push({ offset: f, transform: `scale(${Math.pow(ZOOM_DA_NEVOA, t).toFixed(5)})`, opacity: Math.pow(Math.sin(Math.PI * t), 1.3) });	// Raios de poeira: crescem, são mais fortes no meio do zoom e somem nas pontas
		quadros.poeira.push({ offset: f, transform: `scale(${Math.pow(ZOOM_DA_POEIRA, t).toFixed(5)})`, opacity: Math.sin(Math.PI * t) });	// Grãozinhos: crescem mais rápido que os raios e também somem nas pontas
		quadros.textosFora.push({ offset: f, opacity: 1 - passoSuave(0.05, 0.4, t) });	// Título da tela de fora: some logo no começo
		quadros.textosDentro.push({ offset: f, opacity: passoSuave(0.6, 0.95, t) });	// Título da tela de dentro: aparece perto do fim
	}
	return quadros;														// Devolve os quadros de todas as camadas
}

/* ---------- Animação ---------- */
// Função que toca o zoom: recebe os elementos de cada camada (fora e dentro) e os quadros calculados, e devolve a lista de animações
function tocarZoom(elementos, quadros) {
	const opcoes = { duration: DURACAO_ZOOM, easing: CURVA_ZOOM, fill: "both" };	// Duração, ritmo e "fill: both" (mantém o primeiro e o último quadro parados, sem piscar)
	return [																// Lista das animações (uma por camada)
		elementos.fora.animate(quadros.fora, opcoes),							// Tela de fora
		elementos.dentro.animate(quadros.dentro, opcoes),					// Tela de dentro
		elementos.fundoFora.animate(quadros.fundoFora, opcoes),				// Fundo da tela de fora
		elementos.fundoDentro.animate(quadros.fundoDentro, opcoes),			// Fundo da tela de dentro
		elementos.nevoa.animate(quadros.nevoa, opcoes),						// Raios de poeira
		elementos.poeira.animate(quadros.poeira, opcoes),					// Grãozinhos de poeira
		elementos.textosFora.animate(quadros.textosFora, opcoes),			// Textos da tela de fora
		elementos.textosDentro.animate(quadros.textosDentro, opcoes)			// Textos da tela de dentro
	];
}