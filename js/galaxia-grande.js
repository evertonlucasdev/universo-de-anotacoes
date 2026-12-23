/* Desenha a galáxia grande a partir de "campos" calculados ponto a ponto: luz das estrelas, gás rosado e poeira escura (usa util.js e espiral.js) */

/* ---------- Constantes ---------- */
const PASSO_DO_CAMPO = 2.5;			// Quantas unidades do mapa vale cada ponto do campo (com o mapa deitado: 640 x 400 pontos)
const PASSO_DO_CAMPO_EM_PE = 4;		// O mesmo com a tela em pé (250 x 400 pontos): ali o mapa é bem menor na tela, e menos pontos deixam o desenho 2,5 vezes mais rápido, com a mesma nitidez
const TENTATIVAS_ESTRELAS = 60000;	// Quantas posições sorteadas para as estrelinhas (só as que caem em regiões claras ficam)
const TENTATIVAS_ESTRELAS_EM_PE = 24000;	// O mesmo com a tela em pé (a galáxia ocupa menos espaço na tela)

const FIM_DA_LUZ = 1.1;				// Distância ao centro (em raios da galáxia) a partir da qual não há mais braços nem disco: só o brilho fraco em volta

/* ---------- Campos ---------- */
// Função que calcula, para um ponto da galáxia (x, y em unidades do raio, sem inclinação), quanta luz e quanta poeira existem ali
// O resultado fica no objeto "campo": bulbo, disco, bracos, ramos, hii e poeira
function calcularCampo(p, ruido, x, y, campo) {	// Calcula luz e poeira de um ponto
	const r = Math.hypot(x, y);																// Distância ao centro
	// Fora da galáxia (mais da metade dos pontos do mapa) não há luz nem poeira: pula as contas, que são a parte mais demorada do desenho
	if (r > FIM_DA_LUZ) {
		campo.bulbo = campo.disco = campo.bracos = campo.ramos = campo.hii = campo.poeira = 0;	// Tudo zero
		return;																				// Ponto pronto
	}
	const angulo = Math.atan2(y, x);														// Direção do ponto, vista do centro
	const t = Math.min(1, Math.max(0, (r - INICIO_BRACO_GRANDE) / (1 - INICIO_BRACO_GRANDE)));	// Posição ao longo dos braços (0 = centro, 1 = ponta)
	const largura = 0.09 + 0.16 * r;														// Largura dos braços: crescem conforme se afastam do centro
	const raioSeguro = Math.max(r, 0.04);													// Evita contas com raio zero bem no centro
	let bracos = 0;																			// Força dos braços principais neste ponto
	let ramos = 0;																			// Força dos ramos finos entre os braços
	let poeira = 0;																			// Força da poeira escura neste ponto

	// Para cada braço, mede o quanto o ponto está perto dele
	for (let b = 0; b < p.bracos; b++) {	// Repete para cada braço
		const alvo = p.sentido * ((b / p.bracos) * 2 * Math.PI + 2 * Math.PI * p.voltas * t);	// Direção em que o braço está nesta distância do centro
		let diferenca = angulo - alvo;														// Diferença entre a direção do ponto e a do braço
		diferenca -= 2 * Math.PI * Math.round(diferenca / (2 * Math.PI));					// Corrige para ficar entre -180 e 180 graus
		const lateral = diferenca * raioSeguro;												// Distância lateral até o braço (comprimento do arco)
		const nucleoDoBraco = Math.exp(-Math.pow(lateral / largura, 2));					// Parte brilhante do braço (formato de sino)
		const halosDoBraco = 0.4 * Math.exp(-Math.pow(lateral / (2.4 * largura), 2));	// Parte larga e suave em volta, que faz o braço parecer grosso
		bracos = Math.max(bracos, nucleoDoBraco, halosDoBraco);							// Fica com o mais forte entre os dois
		const dentro = lateral * p.sentido - 0.8 * largura;									// Distância até a faixa de poeira, que fica na borda interna do braço
		poeira = Math.max(poeira, Math.exp(-Math.pow(dentro / (0.65 * largura), 2)));		// Faixa de poeira ao longo do braço

		// Ramos finos entre os braços principais (só do meio para fora)
		const alvoRamo = p.sentido * (((b + 0.5) / p.bracos) * 2 * Math.PI + 2 * Math.PI * p.voltas * t);	// Direção do ramo
		let diferencaRamo = angulo - alvoRamo;												// Diferença até o ramo
		diferencaRamo -= 2 * Math.PI * Math.round(diferencaRamo / (2 * Math.PI));			// Corrige para -180 a 180 graus
		const larguraRamo = 0.05 + 0.08 * r;												// Ramos são mais finos que os braços
		ramos = Math.max(ramos, Math.exp(-Math.pow(diferencaRamo * raioSeguro / larguraRamo, 2)));	// Força do ramo neste ponto
	}

	const desvanecer = Math.min(1, Math.max(0, (FIM_DA_LUZ - r) / 0.3));						// As bordas da galáxia somem suavemente
	const grumos = ruido(x * 7 + 1.3, y * 7 + 4.1, 4);										// Manchas que deixam os braços "empelotados" (0 a 1)
	const forcaGrumos = Math.min(1.6, Math.max(0.15, 0.9 + 3.2 * (grumos - 0.5)));			// Traduz as manchas em um multiplicador de luz
	const porRegiao = ruido(x * 2.5 + 8.2, y * 2.5 + 1.1, 3);								// Mancha grande que deixa pedaços de braço mais fortes que outros
	const falhas = Math.min(1, Math.max(0.35, 0.5 + 2.2 * (porRegiao - 0.4)));				// Alguns trechos dos braços ficam mais fracos
	const aberturaRamos = Math.min(1, Math.max(0, (ruido(x * 4 + 30, y * 4 + 12, 3) - 0.45) * 6));	// Os ramos aparecem só em alguns trechos
	const nasceRamo = Math.min(1, Math.max(0, (r - 0.3) / 0.2));							// Ramos só existem longe do centro

	campo.bulbo = 1.5 * Math.exp(-r / 0.07) + 0.55 * Math.exp(-(r * r) / (0.2 * 0.2));		// Luz do núcleo: muito forte no centro e caindo rápido
	campo.disco = 0.42 * Math.exp(-r / 0.45) * desvanecer * (0.75 + 0.5 * porRegiao);		// Luz suave do disco todo, com leve irregularidade
	campo.bracos = bracos * (0.4 + 0.6 * Math.exp(-r / 0.7)) * desvanecer * forcaGrumos * falhas;	// Luz dos braços principais
	campo.ramos = ramos * aberturaRamos * nasceRamo * 0.32 * desvanecer * forcaGrumos;		// Luz dos ramos finos
	const nuvensDeGas = ruido(x * 14 + 40, y * 14 + 7, 3);									// Manchas pequenas onde nascem estrelas
	campo.hii = bracos * Math.min(1, Math.max(0, (nuvensDeGas - 0.58) * 6)) * Math.min(1, Math.max(0, (r - 0.18) / 0.15)) * desvanecer * 0.5;	// Gás rosado dentro dos braços, longe do núcleo
	const manchaPoeira = ruido(x * 6 + 3, y * 6 + 9, 4);									// Manchas que deixam a poeira em fiapos irregulares
	const poeiraDosBracos = poeira * Math.min(1, Math.max(0.1, 0.2 + 2.6 * (manchaPoeira - 0.35))) * Math.min(1, r / 0.12);	// Poeira em fiapos, ao longo dos braços
	const poeiraSolta = Math.min(1, Math.max(0, (ruido(x * 3.5 + 50, y * 3.5 + 20, 4) - 0.55) * 4)) * Math.exp(-r / 0.55) * 0.55;	// Nuvens de poeira espalhadas pelo disco
	campo.poeira = Math.min(1, poeiraDosBracos * 0.9 + poeiraSolta);						// Quantidade total de poeira (0 a 1)
}

/* ---------- Desenho ---------- */
// Função que diz quantos pixels reais o canvas da galáxia tem por unidade do mapa; com a tela em pé o mapa é pequeno, e desenhar só os pixels que a tela tem poupa tempo e memória
function densidadeDaGalaxiaGrande() {
	const daTela = window.devicePixelRatio || 1;							// Pixels reais por pixel da página
	if (!formatoDoMapa.emPe) return Math.min(daTela, 2);					// Mapa deitado: como sempre (limitado a 2)
	return Math.min(2, Math.ceil(window.innerWidth * daTela / formatoDoMapa.largura * 4) / 4);	// Em pé: o mapa ocupa no máximo a largura da janela; em degraus de 0,25, para não redesenhar a cada pixel que a janela muda
}

// Função que desenha a galáxia grande: imagem suave de luz e poeira, mais estrelinhas nítidas por cima
function desenharGalaxiaGrande(canvas, p, geo) {	// Desenha a galáxia grande no canvas recebido
	const larguraMapa = formatoDoMapa.largura;								// Largura do mapa, no formato de agora (em pé ou deitado; vem do espiral.js)
	const alturaMapa = formatoDoMapa.altura;								// Altura do mapa
	const passo = formatoDoMapa.emPe ? PASSO_DO_CAMPO_EM_PE : PASSO_DO_CAMPO;	// Quantas unidades do mapa cada ponto do campo representa
	const colunasCampo = larguraMapa / passo;								// Quantos pontos o campo tem na horizontal
	const linhasCampo = alturaMapa / passo;									// Quantos pontos o campo tem na vertical
	const tentativas = formatoDoMapa.emPe ? TENTATIVAS_ESTRELAS_EM_PE : TENTATIVAS_ESTRELAS;	// Quantas posições sorteadas para as estrelinhas
	const pincel = prepararCanvas(canvas, larguraMapa, alturaMapa, densidadeDaGalaxiaGrande());	// Prepara o canvas do tamanho do mapa (função do util.js)
	const ruido = criarRuido(p.semente + 4242);								// Ruído previsível desta galáxia (função do util.js)
	const sorteio = criarSorteador(p.semente + 777);						// Sorteador previsível desta galáxia
	const campo = { bulbo: 0, disco: 0, bracos: 0, ramos: 0, hii: 0, poeira: 0 };	// Onde calcularCampo guarda o resultado de cada ponto
	const angulo = p.giro * Math.PI / 180;									// Rotação em radianos
	const cosseno = Math.cos(angulo);										// Cosseno da rotação
	const seno = Math.sin(angulo);											// Seno da rotação
	const k = p.achatamentoGrande;											// Achatamento da versão grande
	const rgbHalo = hexParaRgb(p.corHalo);									// Cor do brilho em volta, como números de 0 a 255

	// Imagem de baixa resolução onde a luz e a poeira são calculadas
	const imagem = pincel.createImageData(colunasCampo, linhasCampo);		// Imagem vazia (4 números por ponto: vermelho, verde, azul e transparência)
	const dados = imagem.data;												// Lista de números da imagem
	const densidadeEstrelas = new Float32Array(colunasCampo * linhasCampo);	// Quantas estrelinhas cabem em cada ponto (usado depois)

	// Percorre cada ponto da imagem
	for (let linha = 0; linha < linhasCampo; linha++) {	// Para cada linha do campo
		for (let coluna = 0; coluna < colunasCampo; coluna++) {	// Para cada coluna da linha
			const dx = (coluna + 0.5) * passo - geo.cx;						// Posição horizontal no mapa, a partir do centro da galáxia
			const dy = (linha + 0.5) * passo - geo.cy;						// Posição vertical no mapa, a partir do centro da galáxia
			const x = (dx * cosseno + dy * seno) / geo.raio;				// Desfaz a rotação e mede em unidades do raio (horizontal)
			const y = ((-dx * seno + dy * cosseno) / k) / geo.raio;			// Desfaz a rotação e o achatamento e mede em unidades do raio (vertical)
			calcularCampo(p, ruido, x, y, campo);							// Calcula luz e poeira neste ponto
			const r = Math.hypot(x, y);										// Distância ao centro

			// Cor da luz de cada coisa (de 0 a 1)
			const mistura = Math.min(1, r * 1.1);							// 0 no centro, 1 na borda
			const luzDisco = campo.disco * 0.9;								// Luz do disco
			const luzBracos = campo.bracos * 1.15 + campo.ramos * 1.1;		// Luz dos braços e ramos
			let vermelho = campo.bulbo * 1.0 + luzDisco * (0.95 - 0.5 * mistura) + luzBracos * (0.55 + 0.1 * rgbHalo[0] / 255) + campo.hii * 0.95;	// Soma da luz vermelha
			let verde = campo.bulbo * 0.78 + luzDisco * (0.78 - 0.18 * mistura) + luzBracos * (0.68 + 0.05 * rgbHalo[1] / 255) + campo.hii * 0.34;	// Soma da luz verde
			let azul = campo.bulbo * 0.5 + luzDisco * (0.62 + 0.3 * mistura) + luzBracos * (0.95 + 0.05 * rgbHalo[2] / 255) + campo.hii * 0.6;	// Soma da luz azul
			const brilhoHalo = 0.07 * Math.exp(-Math.max(0, r - 0.2) / 0.5);	// Brilho fraco em volta de toda a galáxia
			vermelho += brilhoHalo * rgbHalo[0] / 255;						// Acrescenta o brilho do halo (vermelho)
			verde += brilhoHalo * rgbHalo[1] / 255;						// Acrescenta o brilho do halo (verde)
			azul += brilhoHalo * rgbHalo[2] / 255;							// Acrescenta o brilho do halo (azul)

			// A poeira escurece a luz, mais o azul do que o vermelho (por isso ela parece marrom)
			const tau = campo.poeira * 1.6;									// Opacidade da poeira
			vermelho *= Math.exp(-tau * 0.75);								// Poeira deixa passar mais vermelho
			verde *= Math.exp(-tau * 1.0);									// Poeira deixa passar menos verde
			azul *= Math.exp(-tau * 1.3);									// Poeira deixa passar ainda menos azul

			// Converte a luz em cor de tela, sem estourar o branco, e acrescenta um grão fino para não parecer liso demais
			const grao = 1 + (sorteio() - 0.5) * 0.08;						// Variação de 4% para mais ou para menos
			const cr = (1 - Math.exp(-vermelho * 1.25)) * grao;				// Cor final: vermelho
			const cg = (1 - Math.exp(-verde * 1.25)) * grao;				// Cor final: verde
			const cb = (1 - Math.exp(-azul * 1.25)) * grao;					// Cor final: azul
			const forca = Math.min(1, Math.max(cr, cg, cb));				// A transparência segue o ponto mais claro: onde não há luz, o fundo aparece
			const posicao = (linha * colunasCampo + coluna) * 4;			// Onde este ponto começa na lista de números
			dados[posicao] = forca > 0.002 ? Math.min(255, 255 * cr / forca) : 0;		// Vermelho (sem a transparência embutida)
			dados[posicao + 1] = forca > 0.002 ? Math.min(255, 255 * cg / forca) : 0;	// Verde
			dados[posicao + 2] = forca > 0.002 ? Math.min(255, 255 * cb / forca) : 0;	// Azul
			dados[posicao + 3] = 255 * forca;								// Transparência

			// Densidade de estrelinhas: segue a luz das estrelas e some onde há poeira
			densidadeEstrelas[linha * colunasCampo + coluna] = (campo.bulbo * 0.6 + campo.disco * 0.55 + campo.bracos * 1.3 + campo.ramos * 1.2) * Math.exp(-tau * 0.9);	// Guarda a densidade de estrelinhas deste ponto
		}
	}

	// Leva a imagem de baixa resolução para um canvas pequeno e depois a estica, suavizada, sobre o canvas grande
	const pequeno = document.createElement("canvas");						// Canvas temporário, só para esticar a imagem
	pequeno.width = colunasCampo;											// Largura do canvas temporário
	pequeno.height = linhasCampo;											// Altura do canvas temporário
	pequeno.getContext("2d").putImageData(imagem, 0, 0);					// Coloca a imagem calculada no canvas temporário
	pincel.imageSmoothingEnabled = true;									// Liga a suavização ao esticar
	pincel.imageSmoothingQuality = "high";									// Pede a suavização de melhor qualidade
	pincel.drawImage(pequeno, 0, 0, larguraMapa, alturaMapa);				// Estica a imagem até o tamanho do mapa

	// Estrelinhas nítidas por cima: sorteia posições e guarda só as que caem onde há luz
	pincel.globalCompositeOperation = "lighter";							// Luzes se somam
	let densidadeMaxima = 0;												// Maior densidade encontrada
	for (let i = 0; i < densidadeEstrelas.length; i++) densidadeMaxima = Math.max(densidadeMaxima, densidadeEstrelas[i]);	// Procura a maior densidade
	for (let i = 0; i < tentativas; i++) {	// Para cada posição sorteada
		const mx = sorteio() * larguraMapa;								// Posição horizontal sorteada no mapa
		const my = sorteio() * alturaMapa;									// Posição vertical sorteada no mapa
		const coluna = Math.min(colunasCampo - 1, Math.floor(mx / passo));	// Coluna do campo onde a posição cai
		const linha = Math.min(linhasCampo - 1, Math.floor(my / passo));	// Linha do campo onde a posição cai
		const densidade = densidadeEstrelas[linha * colunasCampo + coluna] / densidadeMaxima;	// Densidade ali, de 0 a 1
		if (sorteio() > Math.pow(densidade, 0.8) * 0.9) continue;			// Quanto menor a densidade, menor a chance de ficar uma estrelinha
		const quente = sorteio() < 0.35 + 0.5 * (1 - Math.min(1, densidade * 2));	// Perto do centro predominam estrelas amareladas
		const cor = quente ? [255, 222, 175] : [190, 212, 255];				// Amarelada ou azulada
		const brilho = 0.2 + sorteio() * sorteio() * 0.7;								// Brilho da estrelinha
		ponto(pincel, mx, my, 0.35 + Math.pow(sorteio(), 5) * 1.7, cor, brilho);	// Estrelinha (poucas grandes)
		if (sorteio() < 0.004) mancha(pincel, mx, my, 5 + sorteio() * 6, cor, 0.35);	// Raramente, uma estrela maior com luz em volta
	}
	pincel.globalCompositeOperation = "source-over";						// Volta ao modo normal
}