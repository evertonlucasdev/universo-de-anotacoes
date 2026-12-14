/* Desenha um céu: nuvens de poeira cósmica e um campo de estrelas, sempre iguais para a mesma semente (usa util.js; é usado pelo fundo.js, nas telas da galáxia e do sistema, e pelo fundo-cadastro.js) */

/* ---------- Cores ---------- */
const PALETA_NUVENS = [[60, 95, 210], [125, 75, 195], [205, 80, 135], [45, 150, 170]];	// Cores das nuvens, em ordem: azul, violeta, rosa e verde-azulado

/* ---------- Estrelas e poeira (janela inteira) ---------- */
// Função que desenha, no canvas recebido, as nuvens de poeira cósmica e o campo de estrelas, sempre iguais para a mesma semente
function desenharEstrelas(canvas, semente) {	// Desenha nuvens e estrelas da janela
	const largura = window.innerWidth;									// Largura da janela
	const altura = window.innerHeight;									// Altura da janela
	const pincel = prepararCanvas(canvas, largura, altura);				// Prepara o canvas do tamanho da janela
	const sorteio = criarSorteador(semente + 31);						// Sorteador previsível para as estrelas
	const ruido = criarRuido(semente + 99);								// Ruído previsível para as nuvens

	// Nuvens de gás e poeira: uma imagem pequena de manchas suaves, esticada sobre a janela
	const passo = 6;													// Cada ponto da imagem pequena vale 6 pixels da janela
	const colunas = Math.ceil(largura / passo);							// Quantos pontos na horizontal
	const linhas = Math.ceil(altura / passo);							// Quantos pontos na vertical
	const nuvens = pincel.createImageData(colunas, linhas);				// Imagem vazia para as nuvens
	for (let linha = 0; linha < linhas; linha++) {	// Para cada linha da imagem das nuvens
		for (let coluna = 0; coluna < colunas; coluna++) {	// Para cada coluna da linha
			const x = coluna * passo / 520;								// Posição horizontal na escala do ruído (nuvens com ~500 pixels)
			const y = linha * passo / 520;								// Posição vertical na escala do ruído
			const forma = ruido(x, y, 5);								// Onde há nuvem (0 a 1)
			const tom = ruido(x * 0.8 + 40, y * 0.8 + 11, 3);			// Qual a cor da nuvem (0 a 1)
			const sombra = ruido(x * 1.6 + 90, y * 1.6 + 30, 4);		// Onde há poeira escura (0 a 1)
			const forca = Math.pow(Math.min(1, Math.max(0, (forma - 0.5) * 3.2)), 1.4) * 0.2;	// Força da nuvem colorida (suave, no máximo 20%)
			// A cor vai passando do azul ao violeta, ao rosa e ao verde-azulado, sem cortes bruscos, conforme o tom
			const posicaoNaPaleta = Math.min(1, Math.max(0, (tom - 0.3) / 0.4)) * (PALETA_NUVENS.length - 1);	// Onde o tom cai na lista de cores (0 a 3)
			const indice = Math.min(PALETA_NUVENS.length - 2, Math.floor(posicaoNaPaleta));	// Cor de baixo da dupla que será misturada
			const quanto = posicaoNaPaleta - indice;					// Quanto da cor de cima entra na mistura (0 a 1)
			const cor = [0, 1, 2].map(function (c) { return PALETA_NUVENS[indice][c] * (1 - quanto) + PALETA_NUVENS[indice + 1][c] * quanto; });	// Mistura suave entre duas cores vizinhas
			const escuro = Math.min(1, Math.max(0, (sombra - 0.5) * 2.2)) * 0.22;	// Força da poeira escura (bem suave, no máximo 22%)
			const total = forca + escuro;								// Força somada das duas coisas
			const parteColorida = total > 0 ? forca / total : 0;		// Quanto da mistura é nuvem colorida (o resto é poeira escura, que é preta)
			const posicao = (linha * colunas + coluna) * 4;				// Onde este ponto começa na lista de números
			nuvens.data[posicao] = cor[0] * parteColorida;				// Vermelho (mistura suave entre a cor e o preto)
			nuvens.data[posicao + 1] = cor[1] * parteColorida;			// Verde
			nuvens.data[posicao + 2] = cor[2] * parteColorida;			// Azul
			nuvens.data[posicao + 3] = 255 * total;						// Transparência: a soma das duas forças
		}
	}
	const pequeno = document.createElement("canvas");					// Canvas temporário, só para esticar as nuvens
	pequeno.width = colunas;											// Largura do canvas temporário
	pequeno.height = linhas;											// Altura do canvas temporário
	pequeno.getContext("2d").putImageData(nuvens, 0, 0);				// Coloca as nuvens no canvas temporário
	pincel.imageSmoothingEnabled = true;								// Liga a suavização ao esticar
	pincel.imageSmoothingQuality = "high";								// Pede a suavização de melhor qualidade
	pincel.drawImage(pequeno, 0, 0, largura, altura);					// Estica as nuvens até o tamanho da janela

	// Estrelas por cima das nuvens
	const quantidade = Math.round(largura * altura / 2200);				// Uma estrela a cada ~2200 pixels
	for (let i = 0; i < quantidade; i++) {	// Para cada estrela
		const x = sorteio() * largura;									// Posição horizontal
		const y = sorteio() * altura;									// Posição vertical
		const sorte = sorteio();										// Número que decide o "tipo" da estrela
		const cor = sorte < 0.15 ? [255, 214, 170] : sorte < 0.4 ? [190, 210, 255] : [255, 255, 255];	// Algumas alaranjadas, algumas azuladas, a maioria branca
		const brilho = 0.25 + sorteio() * sorteio() * 0.75;				// Brilho: a maioria fraca, poucas fortes
		ponto(pincel, x, y, 0.4 + sorteio() * sorteio() * 1.3, cor, brilho);	// Estrelinha nítida
		// As mais fortes ganham uma luz suave em volta
		if (brilho > 0.8) mancha(pincel, x, y, 5 + sorteio() * 5, cor, 0.25);	// Halo discreto
	}
}