/* Desenha a poeira estelar do zoom entre o Universo e a Galáxia: raios suaves de poeira saindo do foco do zoom e grãozinhos brilhantes (usa util.js) */

/* ---------- Elementos e constantes ---------- */
const canvasNevoa = document.querySelector("#nevoa");	// <canvas> dos raios suaves de poeira (só fica visível durante o zoom)
const canvasPoeira = document.querySelector("#poeira");	// <canvas> dos grãozinhos brilhantes (só fica visível durante o zoom)
const CELULA_NEVOA = 6;									// Cada ponto do campo de poeira vale 6 pixels da janela (o navegador estica e suaviza)
const RAIOS_DA_NEVOA = 13;								// Quantidade de "raios" de poeira em volta do foco (maior = raios mais finos e numerosos)
const FORCA_NEVOA = 0.27;								// Força máxima da poeira em raios (1 seria opaca); ajuste aqui para deixar mais leve ou mais pesada
const GRAOS_DE_POEIRA = 520;							// Quantos grãozinhos brilhantes
const COR_FRIA_NEVOA = [185, 205, 255];					// Cor principal da poeira: branco azulado
const COR_QUENTE_NEVOA = [255, 226, 200];				// Cor de alguns trechos da poeira: branco amarelado

/* ---------- Auxiliar ---------- */
// Função que dá 0 até "inicio", 1 a partir de "fim" e uma curva suave no meio
function degrauSuave(inicio, fim, x) {
	const t = Math.min(1, Math.max(0, (x - inicio) / (fim - inicio)));	// Posição de x entre início e fim, travada de 0 a 1
	return t * t * (3 - 2 * t);											// Curva que começa e termina devagar
}

/* ---------- Desenho ---------- */
// Função que desenha a poeira do zoom para um foco (focoX, focoY, em pixels da janela): é o ponto de onde o zoom parece sair
function prepararNevoa(focoX, focoY) {
	const largura = window.innerWidth;									// Largura da janela
	const altura = window.innerHeight;									// Altura da janela
	const meiaDiagonal = Math.hypot(largura, altura) / 2;				// Distância do centro da janela até um canto (serve de régua)
	const ruido = criarRuido(8675309);									// Ruído previsível: a poeira é sempre igual para o mesmo foco

	// Raios suaves de poeira: um campo pequeno, calculado ponto a ponto e esticado sobre a janela
	const colunas = Math.ceil(largura / CELULA_NEVOA);					// Pontos do campo na horizontal
	const linhas = Math.ceil(altura / CELULA_NEVOA);					// Pontos do campo na vertical
	canvasNevoa.width = colunas;										// O canvas tem o tamanho do campo (o CSS estica até a janela)
	canvasNevoa.height = linhas;										// Altura do canvas
	const pincelNevoa = canvasNevoa.getContext("2d");					// Pincel do canvas da poeira em raios
	const imagem = pincelNevoa.createImageData(colunas, linhas);		// Imagem vazia do campo
	for (let linha = 0; linha < linhas; linha++) {	// Para cada linha do campo
		for (let coluna = 0; coluna < colunas; coluna++) {	// Para cada ponto da linha
			const dx = (coluna + 0.5) * CELULA_NEVOA - focoX;			// Distância horizontal até o foco, em pixels
			const dy = (linha + 0.5) * CELULA_NEVOA - focoY;			// Distância vertical até o foco, em pixels
			const distancia = Math.hypot(dx, dy) / meiaDiagonal;		// Distância ao foco (0 no foco, 1 num canto da janela)
			const angulo = Math.atan2(dy, dx);							// Direção do ponto, vista do foco
			const raio = Math.log(1 + distancia * 6);					// Distância comprimida: as manchas mudam devagar ao longo do raio
			// Ruído "em volta" do foco: variar muito com o ângulo e pouco com a distância cria raios saindo do foco
			const u = Math.cos(angulo) * RAIOS_DA_NEVOA + raio * 0.9;	// Primeira coordenada do ruído (o círculo de cos e sen fecha sem emenda)
			const v = Math.sin(angulo) * RAIOS_DA_NEVOA + raio * 1.3;	// Segunda coordenada do ruído
			const raios = ruido(u, v, 5);								// Onde há raio de poeira (0 a 1)
			const nuvem = ruido(dx / 240 + 7, dy / 240 + 3, 3);			// Mancha larga e suave que deixa alguns trechos mais fortes que outros
			const quente = degrauSuave(0.4, 0.7, ruido(u * 0.5 + 30, v * 0.5 + 9, 2));	// Onde a poeira é amarelada em vez de azulada
			const forcaDoRaio = Math.pow(degrauSuave(0.38, 0.85, raios), 1.6) * (0.45 + 0.55 * degrauSuave(0.3, 0.7, nuvem));	// Força da poeira neste ponto
			const envelope = degrauSuave(0.05, 0.32, distancia) * (1 - 0.6 * degrauSuave(0.9, 1.5, distancia));	// Perto do foco fica limpo (dá para ver a galáxia) e bem longe enfraquece
			const posicao = (linha * colunas + coluna) * 4;				// Onde este ponto começa na lista de números da imagem
			imagem.data[posicao] = COR_FRIA_NEVOA[0] * (1 - quente) + COR_QUENTE_NEVOA[0] * quente;		// Vermelho
			imagem.data[posicao + 1] = COR_FRIA_NEVOA[1] * (1 - quente) + COR_QUENTE_NEVOA[1] * quente;	// Verde
			imagem.data[posicao + 2] = COR_FRIA_NEVOA[2] * (1 - quente) + COR_QUENTE_NEVOA[2] * quente;	// Azul
			imagem.data[posicao + 3] = 255 * forcaDoRaio * envelope * FORCA_NEVOA;	// Transparência: a força da poeira
		}
	}
	pincelNevoa.putImageData(imagem, 0, 0);								// Coloca o campo no canvas

	// Grãozinhos brilhantes: pequenos traços apontando para longe do foco, maiores quanto mais longe dele
	const pincelPoeira = prepararCanvas(canvasPoeira, largura, altura);	// Prepara o canvas dos grãos (função do util.js)
	pincelPoeira.lineCap = "round";										// Pontas arredondadas nos traços
	const sorteio = criarSorteador(271828);								// Sorteador previsível para os grãos
	for (let i = 0; i < GRAOS_DE_POEIRA; i++) {	// Para cada grão
		const direcao = sorteio() * 2 * Math.PI;						// Direção do grão, vista do foco
		const distancia = (0.08 + 0.97 * Math.sqrt(sorteio())) * meiaDiagonal;	// Distância ao foco (a raiz espalha por igual pela área)
		const x = focoX + Math.cos(direcao) * distancia;				// Posição horizontal do grão
		const y = focoY + Math.sin(direcao) * distancia;				// Posição vertical do grão
		const sorte = sorteio();										// Número que decide o tipo e o brilho do grão
		const cor = sorte < 0.3 ? COR_QUENTE_NEVOA : [215, 228, 255];	// Alguns grãos amarelados, a maioria branco-azulada
		const brilho = 0.25 + sorteio() * 0.6;							// Brilho do grão
		const espessura = 0.5 + sorteio() * sorteio() * 1.6;			// Espessura do grão
		const comprimento = (1 + 6 * distancia / meiaDiagonal) * (0.4 + sorteio());	// Comprimento do traço: cresce com a distância ao foco
		pincelPoeira.strokeStyle = `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, ${brilho})`;	// Cor do traço com a transparência pedida
		pincelPoeira.lineWidth = espessura;								// Espessura do traço
		pincelPoeira.beginPath();										// Começa um novo traço
		pincelPoeira.moveTo(x - Math.cos(direcao) * comprimento, y - Math.sin(direcao) * comprimento);	// Ponto de trás do traço (mais perto do foco)
		pincelPoeira.lineTo(x, y);										// Ponto da frente do traço
		pincelPoeira.stroke();											// Desenha o traço
		if (brilho > 0.75) mancha(pincelPoeira, x, y, 4 + sorteio() * 5, cor, 0.25);	// Os mais brilhantes ganham uma luz suave em volta
	}
}