/* Desenha o fundo do Universo no estilo de um campo profundo: preto, brilho difuso em volta de cada galáxia, galáxias distantes, arcos e estrelas com raios (usa util.js, espiral.js e universo.js) */

/* ---------- Elementos e constantes ---------- */
const canvasUniverso = document.querySelector("#fundo-universo");	// <canvas> que cobre a janela inteira, atrás de tudo
const palcoUniverso = document.querySelector("#palco");			// Palco: serve para saber onde o mapa está na janela
const PASSO_TEIA = 5;												// Cada ponto do campo da teia vale 5 pixels da janela
const SEMENTE_UNIVERSO = 20261212;									// Semente fixa: estrelas, galáxias distantes e teia distante são sempre iguais

// Ajustes do visual (mexa aqui para deixar o fundo mais forte ou mais fraco)
const CONCENTRACAO_NA_TEIA = 0.15;									// O quanto as galáxias distantes se juntam ao longo da teia invisível (0 = espalhadas por igual; 0.4 = bem alinhadas)
const AREA_POR_GALAXIA_DISTANTE = 1100;								// Pixels da janela para cada galáxia distante (menor = mais galáxias)
const ESTRELAS_GRANDES = 5;											// Quantas estrelas grandes com raios de difração (algumas podem ser puladas se caírem perto de uma galáxia)
const ESTRELAS_MEDIAS = 24;											// Quantas estrelas médias com raios curtos
const CORES_CLARAS = [[255, 248, 235], [255, 236, 205], [220, 230, 255], [245, 245, 255]];	// Cores das galáxias distantes claras: branca, amarelada e azulada
const CORES_LARANJA = [[255, 160, 80], [255, 135, 65], [255, 185, 110], [240, 110, 60]];	// Cores das galáxias distantes alaranjadas

/* ---------- Pontos e ligações da teia ---------- */
// Função que lista os pontos da teia: um para cada galáxia desenhada no Universo, com a cor do brilho dela
function pontosDoUniverso() {		// Devolve os pontos das galáxias reais
	const nos = [];														// Lista que será devolvida
	const raioMedio = raioMedioDasGalaxias();							// Tamanho médio das miniaturas no formato de agora do mapa (função do universo.js)
	listarGalaxias().forEach(function (galaxia, i) {					// Para cada galáxia salva (função do dados.js)
		const ponto = posicoesDoUniverso()[i];							// Ponto reservado para ela (função do universo.js)
		if (!ponto) return;												// Sem ponto, ela não é desenhada e não entra na teia
		const p = parametrosDaGalaxia(galaxia.id);						// "Jeito" da galáxia (função do espiral.js)
		nos.push({ id: galaxia.id, x: ponto.x, y: ponto.y, rgb: hexParaRgb(p.corHalo), raio: raioMedio * p.tamanho });	// Guarda posição, cor e tamanho
	});
	return nos;															// Devolve os pontos
}

// Função que escolhe quais pontos se ligam: primeiro uma árvore que liga todos pelo caminho mais curto, depois alguns laços extras
function ligarPontos(pontos) {		// Devolve a lista de ligações entre os pontos
	const ligacoes = [];												// Lista de pares [a, b] com os números dos pontos ligados
	if (pontos.length < 2) return ligacoes;								// Com menos de dois pontos não há o que ligar
	const conectados = new Set([0]);									// Começa pelo primeiro ponto
	// Enquanto sobrar ponto solto, liga o mais próximo da rede já formada
	while (conectados.size < pontos.length) {		// Repete até todos os pontos estarem na rede
		let melhor = null;												// Melhor ligação encontrada nesta rodada
		conectados.forEach(function (a) {								// Para cada ponto já conectado
			for (let b = 0; b < pontos.length; b++) {					// Olha todos os pontos
				if (conectados.has(b)) continue;						// Pula quem já está na rede
				const d = Math.hypot(pontos[a].x - pontos[b].x, pontos[a].y - pontos[b].y);	// Distância entre os dois
				if (!melhor || d < melhor.d) melhor = { a: a, b: b, d: d };	// Guarda se for a mais curta até agora
			}
		});
		ligacoes.push([melhor.a, melhor.b]);							// Cria a ligação mais curta
		conectados.add(melhor.b);										// O ponto novo entra na rede
	}
	// Laços extras: cada ponto também se liga ao 2º vizinho mais próximo, se ele não estiver muito mais longe que o 1º
	for (let a = 0; a < pontos.length; a++) {		// Para cada ponto
		const vizinhos = pontos.map(function (q, b) { return { b: b, d: Math.hypot(pontos[a].x - q.x, pontos[a].y - q.y) }; })	// Distância até todos
			.filter(function (v) { return v.b !== a; })					// Tira o próprio ponto
			.sort(function (u, v) { return u.d - v.d; });				// Ordena do mais perto ao mais longe
		const segundo = vizinhos[1];									// 2º mais próximo (pode não existir)
		const jaLigados = segundo && ligacoes.some(function (l) { return (l[0] === a && l[1] === segundo.b) || (l[0] === segundo.b && l[1] === a); });	// Já existe essa ligação?
		if (segundo && !jaLigados && segundo.d < vizinhos[0].d * 1.12 + 20) ligacoes.push([a, segundo.b]);	// Cria o laço se estiver perto o bastante
	}
	return ligacoes;													// Devolve as ligações
}

/* ---------- Filamentos ---------- */
// Função que cria um filamento torto e irregular de (x0, y0) até (x1, y1): lista de pontos com brilho
function criarFilamento(x0, y0, x1, y1, semente, forca, esmaecer) {		// Devolve os pontos de um filamento
	const ruido = criarRuido(semente);									// Ruído previsível só deste filamento (função do util.js)
	const comprimento = Math.hypot(x1 - x0, y1 - y0) || 1;				// Comprimento da reta entre as pontas
	const passos = Math.max(8, Math.ceil(comprimento / 28));			// Em quantos trechos o filamento é dividido
	const nx = -(y1 - y0) / comprimento;								// Direção perpendicular à reta (horizontal)
	const ny = (x1 - x0) / comprimento;									// Direção perpendicular à reta (vertical)
	const curvatura = Math.min(110, comprimento * 0.28);				// O quanto o filamento pode se afastar da reta
	const pontos = [];													// Lista que será devolvida
	for (let k = 0; k <= passos; k++) {									// Para cada ponto do filamento
		const u = k / passos;											// Posição ao longo dele (0 = começo, 1 = fim)
		const desvio = curvatura * Math.pow(Math.sin(Math.PI * u), 0.8) * (ruido(u * 2.2 + 5, 3.7, 2) - 0.5) * 2;	// Afastamento da reta (zero nas pontas)
		const contas = 0.5 + 0.9 * ruido(u * comprimento / 70 + 9, 1.3, 2);	// Brilho em "contas": mais forte em alguns trechos
		const sumir = esmaecer ? Math.pow(1 - u, 1.3) : 1;				// Filamentos soltos vão apagando até sumir
		pontos.push({ x: x0 + (x1 - x0) * u + nx * desvio, y: y0 + (y1 - y0) * u + ny * desvio, i: forca * contas * sumir });	// Guarda o ponto
	}
	return pontos;														// Devolve o filamento
}

// Função que espalha um filamento no campo da teia: cada ponto do campo guarda a luz mais forte que chega nele
function acumularFilamento(campo, colunas, linhas, pontos, largura, escala, origemX, origemY) {		// Soma a luz de um filamento ao campo
	const w = largura * escala;											// Largura do filamento, em pixels da janela
	const margem = Math.ceil(w * 3.4 / PASSO_TEIA);						// Até onde (em pontos do campo) o brilho de um trecho chega
	for (let s = 0; s < pontos.length - 1; s++) {						// Para cada trecho entre dois pontos vizinhos
		const X0 = origemX + pontos[s].x * escala;						// Começo do trecho na janela (horizontal)
		const Y0 = origemY + pontos[s].y * escala;						// Começo do trecho na janela (vertical)
		const X1 = origemX + pontos[s + 1].x * escala;					// Fim do trecho na janela (horizontal)
		const Y1 = origemY + pontos[s + 1].y * escala;					// Fim do trecho na janela (vertical)
		const vx = X1 - X0;												// Vetor do trecho (horizontal)
		const vy = Y1 - Y0;												// Vetor do trecho (vertical)
		const tamanho2 = vx * vx + vy * vy || 1;						// Comprimento do trecho ao quadrado
		const c0 = Math.max(0, Math.floor(Math.min(X0, X1) / PASSO_TEIA) - margem);	// Primeira coluna que o trecho alcança
		const c1 = Math.min(colunas - 1, Math.ceil(Math.max(X0, X1) / PASSO_TEIA) + margem);	// Última coluna que o trecho alcança
		const l0 = Math.max(0, Math.floor(Math.min(Y0, Y1) / PASSO_TEIA) - margem);	// Primeira linha que o trecho alcança
		const l1 = Math.min(linhas - 1, Math.ceil(Math.max(Y0, Y1) / PASSO_TEIA) + margem);	// Última linha que o trecho alcança
		for (let linha = l0; linha <= l1; linha++) {					// Para cada linha perto do trecho
			for (let coluna = c0; coluna <= c1; coluna++) {				// Para cada coluna perto do trecho
				const cx = (coluna + 0.5) * PASSO_TEIA;					// Centro do ponto do campo (horizontal)
				const cy = (linha + 0.5) * PASSO_TEIA;					// Centro do ponto do campo (vertical)
				const t = Math.min(1, Math.max(0, ((cx - X0) * vx + (cy - Y0) * vy) / tamanho2));	// Ponto do trecho mais perto deste ponto do campo (0 a 1)
				const dx = cx - (X0 + t * vx);							// Distância até o trecho (horizontal)
				const dy = cy - (Y0 + t * vy);							// Distância até o trecho (vertical)
				const d2 = dx * dx + dy * dy;							// Distância ao quadrado
				const brilho = pontos[s].i + (pontos[s + 1].i - pontos[s].i) * t;	// Brilho do filamento neste ponto
				const valor = brilho * (Math.exp(-d2 / (w * w)) + 0.4 * Math.exp(-d2 / (w * w * 9)));	// Núcleo fino e brilhante + neblina larga em volta
				const posicao = linha * colunas + coluna;				// Posição deste ponto na lista do campo
				if (valor > campo[posicao]) campo[posicao] = valor;		// Fica com a luz mais forte
			}
		}
	}
}

// Função que borra o campo (média dos vizinhos, duas vezes em cada direção): deixa os filamentos com cara de gás, não de linha
function suavizarCampo(campo, colunas, linhas, raio) {		// Borra o campo
	const temporario = new Float32Array(campo.length);					// Lista de apoio para guardar o resultado de cada passada
	for (let vez = 0; vez < 2; vez++) {									// Repete a suavização duas vezes (fica mais macia)
		// Passada na horizontal: cada ponto vira a média dos vizinhos da mesma linha
		for (let linha = 0; linha < linhas; linha++) {					// Para cada linha
			for (let coluna = 0; coluna < colunas; coluna++) {			// Para cada coluna
				let soma = 0;											// Soma dos vizinhos
				for (let d = -raio; d <= raio; d++) {					// Para cada vizinho de um lado ao outro
					const c = Math.min(colunas - 1, Math.max(0, coluna + d));	// Coluna do vizinho (sem sair da imagem)
					soma += campo[linha * colunas + c];					// Soma o valor do vizinho
				}
				temporario[linha * colunas + coluna] = soma / (2 * raio + 1);	// Guarda a média
			}
		}
		// Passada na vertical: cada ponto vira a média dos vizinhos da mesma coluna
		for (let linha = 0; linha < linhas; linha++) {					// Para cada linha
			for (let coluna = 0; coluna < colunas; coluna++) {			// Para cada coluna
				let soma = 0;											// Soma dos vizinhos
				for (let d = -raio; d <= raio; d++) {					// Para cada vizinho de cima a baixo
					const l = Math.min(linhas - 1, Math.max(0, linha + d));	// Linha do vizinho (sem sair da imagem)
					soma += temporario[l * colunas + coluna];			// Soma o valor do vizinho
				}
				campo[linha * colunas + coluna] = soma / (2 * raio + 1);	// Guarda a média no campo
			}
		}
	}
}

/* ---------- Galáxias distantes, arcos e estrelas com raios ---------- */
// Função que desenha uma galáxia distante: elíptica, laranja (muito afastada), de perfil ou espiral pequena
function desenharGalaxiaDistante(pincel, tipo, x, y, raio, razao, rotacao, cor, alfa, sorteio) {		// Desenha uma galáxia distante
	pincel.save();														// Guarda a posição e a rotação atuais do pincel
	pincel.translate(x, y);												// Leva o pincel até a galáxia
	pincel.rotate(rotacao);												// Gira a galáxia para o lado sorteado
	pincel.scale(1, razao);												// Achata: razão pequena = vista de lado ou alongada
	mancha(pincel, 0, 0, raio * 1.7, cor, alfa);						// Brilho suave da galáxia (função do util.js)
	// Espiral pequena: acrescenta dois braços de pontinhos azulados em volta do núcleo
	if (tipo === "espiral") {		// Só as espirais ganham braços
		const sentido = sorteio() < 0.5 ? 1 : -1;						// Sentido do giro dos braços
		for (let braco = 0; braco < 2; braco++) {						// Para cada braço
			for (let k = 0; k < 18; k++) {								// Para cada pontinho do braço
				const t = k / 17;										// Posição ao longo do braço (0 = perto do núcleo, 1 = ponta)
				const angulo = braco * Math.PI + sentido * t * 3.4;		// Direção do pontinho
				const distancia = raio * (0.3 + 0.9 * t);				// Distância do núcleo
				ponto(pincel, Math.cos(angulo) * distancia, Math.sin(angulo) * distancia, 0.55 + 0.5 * (1 - t), [185, 210, 255], alfa * 0.75 * (1 - 0.5 * t));	// Pontinho azulado
			}
		}
	}
	ponto(pincel, 0, 0, Math.max(0.5, raio * 0.26), tipo === "laranja" ? [255, 205, 150] : [255, 248, 235], Math.min(1, alfa + 0.3));	// Núcleo pequeno e mais claro
	pincel.restore();													// Devolve o pincel à posição e rotação de antes
}

// Função que desenha um arco fino de luz, como os que a gravidade de um aglomerado "estica" nas galáxias do fundo
function desenharArco(pincel, cx, cy, raio, razao, rotacao, inicio, fim, espessura, cor, alfa) {		// Desenha um arco fino de luz
	pincel.save();														// Guarda o estado atual do pincel
	pincel.lineCap = "round";											// Pontas arredondadas
	pincel.beginPath();													// Começa um novo desenho
	pincel.ellipse(cx, cy, raio, raio * razao, rotacao, inicio, fim);	// Trecho de uma elipse (um círculo levemente achatado)
	pincel.strokeStyle = `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, ${alfa * 0.2})`;	// Primeiro um brilho largo e fraco
	pincel.lineWidth = espessura * 3.2;									// Espessura do brilho
	pincel.stroke();													// Traça o brilho
	pincel.strokeStyle = `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, ${alfa})`;	// Depois o fio fino e forte por cima
	pincel.lineWidth = espessura;										// Espessura do fio
	pincel.stroke();													// Traça o fio
	pincel.restore();													// Devolve o pincel ao estado de antes
}

// Função que desenha uma estrela brilhante com raios de difração (3 raios longos que cruzam o centro e 1 horizontal curto, como nas fotos do telescópio Webb)
function desenharEstrelaComRaios(pincel, x, y, comprimento, cor) {		// Desenha uma estrela com raios
	mancha(pincel, x, y, comprimento * 0.14 + 5, cor, 0.6);				// Brilho em volta da estrela
	// Cada raio é uma linha fina que some nas duas pontas
	[[90, 1, 1.1], [30, 1, 1.1], [150, 1, 1.1], [0, 0.4, 0.9]].forEach(function (raio) {	// [ângulo em graus, fração do comprimento, espessura]
		const a = raio[0] * Math.PI / 180;								// Ângulo em radianos
		const dx = Math.cos(a) * comprimento * raio[1];					// Metade do raio (horizontal)
		const dy = Math.sin(a) * comprimento * raio[1];					// Metade do raio (vertical)
		const degrade = pincel.createLinearGradient(x - dx, y - dy, x + dx, y + dy);	// Degradê ao longo do raio
		degrade.addColorStop(0, `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, 0)`);			// Ponta: transparente
		degrade.addColorStop(0.3, `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, 0.1)`);		// Perto da ponta: bem fraco
		degrade.addColorStop(0.5, `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, 0.9)`);		// Centro: forte
		degrade.addColorStop(0.7, `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, 0.1)`);		// Perto da outra ponta: bem fraco
		degrade.addColorStop(1, `rgba(${cor[0]}, ${cor[1]}, ${cor[2]}, 0)`);			// Outra ponta: transparente
		pincel.strokeStyle = degrade;									// Usa o degradê como cor do traço
		pincel.lineWidth = raio[2];										// Espessura do raio
		pincel.beginPath();												// Começa um novo desenho
		pincel.moveTo(x - dx, y - dy);									// Vai até uma ponta
		pincel.lineTo(x + dx, y + dy);									// Traça até a outra ponta
		pincel.stroke();												// Desenha o raio
	});
	ponto(pincel, x, y, Math.max(1, comprimento * 0.012), [255, 255, 255], 1);	// Centro branco e nítido
}

/* ---------- Desenho ---------- */
// Função que desenha o fundo todo, no estilo de um campo profundo: preto, brilho difuso em volta das galáxias, galáxias distantes, arcos e estrelas com raios
function desenharFundoUniverso() {		// Desenha o fundo todo
	const largura = window.innerWidth;									// Largura da janela
	const altura = window.innerHeight;									// Altura da janela
	const pincel = prepararCanvas(canvasUniverso, largura, altura);		// Prepara o canvas do tamanho da janela (função do util.js)
	const caixa = palcoUniverso.getBoundingClientRect();				// Onde o palco está na janela
	const escala = caixa.width / formatoDoMapa.largura;							// Quantos pixels vale cada unidade do mapa
	const origemX = caixa.left;											// Onde o mapa começa na janela (horizontal)
	const origemY = caixa.top;											// Onde o mapa começa na janela (vertical)
	const colunas = Math.ceil(largura / PASSO_TEIA);					// Quantos pontos o campo tem na horizontal
	const linhas = Math.ceil(altura / PASSO_TEIA);						// Quantos pontos o campo tem na vertical
	const campo = new Float32Array(colunas * linhas);					// Luz dos filamentos das galáxias em cada ponto do campo (começa em zero)
	const campoDistante = new Float32Array(colunas * linhas);			// Luz da teia distante (fica à parte para ser borrada mais forte)
	const sorteio = criarSorteador(SEMENTE_UNIVERSO);					// Sorteador previsível do fundo
	const ruido = criarRuido(SEMENTE_UNIVERSO + 7);						// Ruído previsível do fundo
	const nos = pontosDoUniverso();										// Pontos das galáxias reais

	// Teia distante (invisível): pontos fixos espalhados além das bordas, ligados entre si (o "resto do universo")
	const distantes = [];												// Pontos virtuais da teia distante
	for (let i = 0; i < 16; i++) distantes.push({ x: -300 + sorteio() * (formatoDoMapa.largura + 600), y: -250 + sorteio() * (formatoDoMapa.altura + 500) });	// Espalha 16 pontos por uma área maior que o mapa
	ligarPontos(distantes).forEach(function (l, n) {					// Para cada ligação da teia distante
		const a = distantes[l[0]];										// Ponta de um lado
		const b = distantes[l[1]];										// Ponta do outro lado
		acumularFilamento(campoDistante, colunas, linhas, criarFilamento(a.x, a.y, b.x, b.y, SEMENTE_UNIVERSO + n * 13, 0.3, false), 12, escala, origemX, origemY);	// Espalha o filamento no campo distante
	});

	// Teia das galáxias (invisível): só serve para as galáxias distantes se juntarem um pouco ao longo dela, sem aparecer como gás
	ligarPontos(nos).forEach(function (l) {								// Para cada ligação entre galáxias
		const a = nos[l[0]];											// Galáxia de um lado
		const b = nos[l[1]];											// Galáxia do outro lado
		const chave = a.id < b.id ? a.id + "|" + b.id : b.id + "|" + a.id;	// Nome da ligação, igual qualquer que seja a ordem (assim o filamento não muda de forma)
		const base = numeroDoId(chave);									// Número previsível desta ligação
		acumularFilamento(campo, colunas, linhas, criarFilamento(a.x, a.y, b.x, b.y, base, 1.0, false), 15, escala, origemX, origemY);	// Fio principal, mais forte
		acumularFilamento(campo, colunas, linhas, criarFilamento(a.x, a.y, b.x, b.y, base + 101, 0.3, false), 10, escala, origemX, origemY);	// Fio secundário, mais fino e fraco
	});

	// Borra os dois campos (a teia distante mais forte) e junta os dois em um só
	suavizarCampo(campo, colunas, linhas, 2);							// Borrão leve na teia das galáxias
	suavizarCampo(campoDistante, colunas, linhas, 5);					// Borrão forte na teia distante: vira uma neblina
	for (let i = 0; i < campo.length; i++) campo[i] = campo[i] * 1.5 + campoDistante[i] * 1.6;	// Soma os campos, repondo o brilho que o borrão tirou

	// Imagem de baixa resolução com a luz difusa de cada ponto: o brilho em volta de cada galáxia (a teia não aparece)
	const imagem = pincel.createImageData(colunas, linhas);				// Imagem vazia (4 números por ponto)
	const dados = imagem.data;											// Lista de números da imagem
	const luz = new Float32Array(colunas * linhas);						// Quanta luz há em cada ponto (usada para decidir onde ficam as galáxias distantes)
	for (let linha = 0; linha < linhas; linha++) {						// Para cada linha da imagem
		for (let coluna = 0; coluna < colunas; coluna++) {				// Para cada coluna da linha
			const posicao = linha * colunas + coluna;					// Posição deste ponto na lista do campo
			const mx = ((coluna + 0.5) * PASSO_TEIA - origemX) / escala;	// Posição horizontal no mapa
			const my = ((linha + 0.5) * PASSO_TEIA - origemY) / escala;	// Posição vertical no mapa
			const textura = ruido(mx / 38 + 3, my / 38 + 7, 4);			// Manchas pequenas que deixam o gás "esfiapado" (0 a 1)
			const gas = campo[posicao] * (0.55 + 0.8 * textura);		// Luz do gás: filamento modulado pela textura

			// Brilho em volta de cada galáxia (como a luz difusa de um aglomerado), com um toque da cor do brilho dela
			let luzNos = 0;												// Luz somada dos nós neste ponto
			let nosR = 0;												// Cor somada dos nós (vermelho)
			let nosG = 0;												// Cor somada dos nós (verde)
			let nosB = 0;												// Cor somada dos nós (azul)
			for (let k = 0; k < nos.length; k++) {						// Para cada galáxia
				const ddx = mx - nos[k].x;								// Distância até a galáxia (horizontal)
				const ddy = my - nos[k].y;								// Distância até a galáxia (vertical)
				const raioNo = nos[k].raio * 2.1;						// Alcance do brilho do nó
				const peso = Math.exp(-(ddx * ddx + ddy * ddy) / (raioNo * raioNo));	// Quanto o nó brilha aqui (forte perto, some longe)
				luzNos += peso;											// Soma a luz
				nosR += peso * nos[k].rgb[0];							// Soma a cor (vermelho)
				nosG += peso * nos[k].rgb[1];							// Soma a cor (verde)
				nosB += peso * nos[k].rgb[2];							// Soma a cor (azul)
			}
			const mediaPesos = luzNos > 0.0001 ? 1 / luzNos : 0;		// Para tirar a média das cores dos nós (guardada antes de mexer em luzNos)
			luzNos *= 0.24 * (0.7 + 0.6 * textura);						// Força final dos nós, esfiapada pela textura

			// Cores do brilho em volta de cada galáxia: branco quente com um toque da cor do halo dela
			const noR = 0.3 * (nosR * mediaPesos / 255) + 0.7 * 1.0;	// Cor do nó (vermelho): 30% a cor da galáxia, 70% branco quente
			const noG = 0.3 * (nosG * mediaPesos / 255) + 0.7 * 0.9;	// Cor do nó (verde)
			const noB = 0.3 * (nosB * mediaPesos / 255) + 0.7 * 0.8;	// Cor do nó (azul)
			const vermelho = luzNos * noR;								// Luz vermelha total
			const verde = luzNos * noG;									// Luz verde total
			const azul = luzNos * noB;									// Luz azul total
			luz[posicao] = gas * CONCENTRACAO_NA_TEIA + luzNos * 0.8;	// Guarda a densidade para o sorteio das galáxias distantes (teia invisível + brilho das galáxias)

			// Converte a luz em cor de tela, sem estourar o branco
			const cr = 1 - Math.exp(-vermelho * 1.3);					// Cor final: vermelho
			const cg = 1 - Math.exp(-verde * 1.3);						// Cor final: verde
			const cb = 1 - Math.exp(-azul * 1.3);						// Cor final: azul
			const forca = Math.min(1, Math.max(cr, cg, cb));			// A transparência segue o ponto mais claro
			const p4 = posicao * 4;										// Onde este ponto começa na lista de números
			dados[p4] = forca > 0.002 ? Math.min(255, 255 * cr / forca) : 0;		// Vermelho (sem a transparência embutida)
			dados[p4 + 1] = forca > 0.002 ? Math.min(255, 255 * cg / forca) : 0;	// Verde
			dados[p4 + 2] = forca > 0.002 ? Math.min(255, 255 * cb / forca) : 0;	// Azul
			dados[p4 + 3] = 255 * forca;								// Transparência
		}
	}

	// Fundo preto-azulado e, por cima, a luz difusa (imagem de baixa resolução esticada e suavizada sobre a janela)
	pincel.fillStyle = "rgb(3, 4, 9)";									// Quase preto, com um fiapo de azul
	pincel.fillRect(0, 0, largura, altura);								// Pinta a janela inteira
	const pequeno = document.createElement("canvas");					// Canvas temporário, só para esticar a imagem
	pequeno.width = colunas;											// Largura do canvas temporário
	pequeno.height = linhas;											// Altura do canvas temporário
	pequeno.getContext("2d").putImageData(imagem, 0, 0);				// Coloca a imagem no canvas temporário
	pincel.imageSmoothingEnabled = true;								// Liga a suavização ao esticar
	pincel.imageSmoothingQuality = "high";								// Pede a suavização de melhor qualidade
	pincel.drawImage(pequeno, 0, 0, colunas * PASSO_TEIA, linhas * PASSO_TEIA);	// Estica a imagem até cobrir a janela

	// Galáxias distantes: muitas, de formas e cores variadas, bem mais numerosas onde há filamentos e aglomerados
	pincel.globalCompositeOperation = "lighter";						// Luzes se somam
	const quantidade = Math.round(largura * altura / AREA_POR_GALAXIA_DISTANTE);	// Quantas galáxias distantes desenhar
	let desenhadas = 0;													// Quantas já foram desenhadas
	for (let tentativa = 0; tentativa < quantidade * 8 && desenhadas < quantidade; tentativa++) {	// Tenta várias vezes; só as sorteadas em regiões claras ficam
		const x = sorteio() * largura;									// Posição horizontal sorteada
		const y = sorteio() * altura;									// Posição vertical sorteada
		const coluna = Math.min(colunas - 1, Math.floor(x / PASSO_TEIA));	// Coluna do campo onde a posição cai
		const linha = Math.min(linhas - 1, Math.floor(y / PASSO_TEIA));	// Linha do campo onde a posição cai
		const chance = 0.06 + 0.94 * Math.min(1, luz[linha * colunas + coluna] * 2.2);	// Chance de ficar: pequena no vazio, grande sobre a teia
		if (sorteio() > chance) continue;								// Sem sorte, tenta outra posição
		const sorte = sorteio();										// Decide o tipo de galáxia
		const tamanho = Math.pow(sorteio(), 3);							// Tamanho: a maioria minúscula, poucas grandes
		const rotacao = sorteio() * Math.PI;							// Para que lado a galáxia aponta
		let tipo = "eliptica";											// Tipo da galáxia
		let raio = 1.2 + tamanho * 5.5;									// Tamanho da galáxia em pixels
		let razao = 0.45 + sorteio() * 0.55;							// Achatamento (1 = redonda, menor = alongada)
		let cor = CORES_CLARAS[Math.floor(sorteio() * CORES_CLARAS.length)];	// Cor da galáxia
		let alfa = 0.25 + sorteio() * 0.55;								// Brilho da galáxia
		if (sorte >= 0.6 && sorte < 0.84) {								// 24%: laranjas e alongadas (galáxias muito distantes, avermelhadas pela distância)
			tipo = "laranja";											// Tipo laranja
			raio = 1.4 + tamanho * 4.2;									// Um pouco menores
			razao = 0.25 + sorteio() * 0.45;							// Bem alongadas
			cor = CORES_LARANJA[Math.floor(sorteio() * CORES_LARANJA.length)];	// Cor alaranjada
			alfa = 0.35 + sorteio() * 0.5;								// Brilho um pouco maior
		} else if (sorte >= 0.84 && sorte < 0.975) {						// 13,5%: galáxias de perfil (discos vistos de lado)
			tipo = "perfil";											// Tipo de perfil
			raio = 2.5 + tamanho * 7;									// Compridas
			razao = 0.12 + sorteio() * 0.1;								// Muito finas
			alfa = 0.35 + sorteio() * 0.5;								// Brilho médio
		} else if (sorte >= 0.975) {									// 2,5%: espirais pequenas
			tipo = "espiral";											// Tipo espiral
			raio = 4.5 + sorteio() * 4;									// Um pouco maiores, para os braços aparecerem
			razao = 0.45 + sorteio() * 0.55;							// Inclinação sorteada
			cor = [200, 220, 255];										// Azulada
			alfa = 0.35 + sorteio() * 0.35;								// Brilho médio
		}
		desenharGalaxiaDistante(pincel, tipo, x, y, raio, razao, rotacao, cor, alfa, sorteio);	// Desenha a galáxia
		desenhadas++;													// Conta mais uma galáxia desenhada
	}

	// Arcos de lente gravitacional em volta de cada galáxia: a luz do fundo esticada pela gravidade do "aglomerado"
	nos.forEach(function (n) {											// Para cada galáxia
		const sorteioArco = criarSorteador(numeroDoId(n.id) + 909);		// Sorteador previsível dos arcos desta galáxia
		const arcos = 1 + Math.floor(sorteioArco() * 3);				// De 1 a 3 arcos
		for (let k = 0; k < arcos; k++) {								// Para cada arco
			const raioArco = (95 + sorteioArco() * 140) * escala;		// Distância do arco até a galáxia
			const inicio = sorteioArco() * 2 * Math.PI;					// Onde o arco começa
			const extensao = 0.12 + sorteioArco() * 0.26;				// Quanto o arco se estende (em radianos): arcos curtos, como os das fotos
			const laranja = sorteioArco() < 0.65;						// Maioria laranja, o resto azulado
			desenharArco(pincel, origemX + n.x * escala, origemY + n.y * escala, raioArco, 0.8 + sorteioArco() * 0.2, sorteioArco() * Math.PI, inicio, inicio + extensao, 0.9 + sorteioArco() * 0.8, laranja ? [255, 150, 80] : [175, 200, 255], 0.3 + sorteioArco() * 0.25);	// Desenha o arco
		}
	});

	// Estrelas médias e grandes, com raios de difração (as grandes e as médias ficam longe das galáxias, para não atrapalhar)
	const posicoesNos = nos.map(function (n) { return { x: origemX + n.x * escala, y: origemY + n.y * escala }; });	// Posições das galáxias na janela
	const totalEstrelas = ESTRELAS_GRANDES + ESTRELAS_MEDIAS;			// Quantas estrelas com raios
	for (let i = 0; i < totalEstrelas; i++) {							// Para cada estrela com raios
		const grande = i < ESTRELAS_GRANDES;							// As primeiras são as grandes
		const x = sorteio() * largura;									// Posição horizontal
		const y = sorteio() * altura;									// Posição vertical
		const comprimento = grande ? 90 + sorteio() * 140 : 14 + sorteio() * sorteio() * 46;	// Comprimento dos raios
		const cor = sorteio() < 0.8 ? [190, 215, 255] : [255, 225, 190];	// Maioria branco-azulada, algumas amareladas
		const folga = grande ? 190 : 80;								// Distância mínima até uma galáxia
		const livre = posicoesNos.every(function (q) { return Math.hypot(q.x - x, q.y - y) > folga; });	// Está longe de todas as galáxias?
		const noTitulo = x < 460 && y < 110;							// Cairia sobre o título?
		const noBotao = x > largura - 220 && y < 90;					// Cairia sobre o botão do Cadastro?
		if (!livre || noTitulo || noBotao) continue;					// Se atrapalharia, pula esta estrela
		desenharEstrelaComRaios(pincel, x, y, comprimento, cor);		// Desenha a estrela com raios
	}

	// Estrelas pequenas da nossa galáxia: poucas e discretas
	const estrelas = Math.round(largura * altura / 12000);				// Quantidade de estrelas pequenas
	for (let i = 0; i < estrelas; i++) {								// Para cada estrela
		const x = sorteio() * largura;									// Posição horizontal
		const y = sorteio() * altura;									// Posição vertical
		const brilho = 0.2 + sorteio() * sorteio() * 0.8;				// Brilho: a maioria fraca, poucas fortes
		const cor = sorteio() < 0.2 ? [255, 214, 170] : [225, 232, 255];	// Algumas alaranjadas, a maioria branco-azulada
		ponto(pincel, x, y, 0.35 + sorteio() * sorteio() * 0.9, cor, brilho);	// Estrelinha nítida
	}
	pincel.globalCompositeOperation = "source-over";					// Volta ao modo normal

	// Escurece as bordas da janela, para a atenção ficar no meio
	const degrade = pincel.createRadialGradient(largura / 2, altura / 2, Math.min(largura, altura) * 0.4, largura / 2, altura / 2, Math.hypot(largura, altura) * 0.55);	// Degradê do centro para as bordas
	degrade.addColorStop(0, "rgba(2, 3, 9, 0)");						// No meio: transparente
	degrade.addColorStop(1, "rgba(2, 3, 9, 0.5)");						// Nas bordas: escuro
	pincel.fillStyle = degrade;											// Usa o degradê como cor de preenchimento
	pincel.fillRect(0, 0, largura, altura);								// Pinta a janela inteira
}

/* ---------- Execução ---------- */
let fundoUniversoAtrasado = true;	// Verdadeiro enquanto o fundo não está desenhado no tamanho atual da janela (no modo Lista ele espera o mapa aparecer; o navegacao.js confere isto)

// Função que desenha o fundo só se o mapa estiver à vista; escondido, anota que ficou para depois
function desenharFundoUniversoSeVisivel() {
	// Modo Lista: o mapa está escondido e desenhar agora só atrasaria a página
	if (!mapaVisivel()) {	// mapaVisivel vem do lista.js
		fundoUniversoAtrasado = true;	// Fica para quando o mapa aparecer
		return;
	}
	desenharFundoUniverso();			// Desenha o fundo agora
	fundoUniversoAtrasado = false;		// Em dia com o tamanho da janela
}

// Desenha ao abrir a página (se o mapa estiver à vista)
desenharFundoUniversoSeVisivel();

// Quando a janela muda de tamanho, refaz o fundo (esperando o redimensionamento parar, para não pesar)
let temporizadorFundo = null;											// Guarda o "relógio" que espera o redimensionamento parar
window.addEventListener("resize", function () {		// Quando a janela muda de tamanho
	clearTimeout(temporizadorFundo);									// Cancela a espera anterior
	temporizadorFundo = setTimeout(desenharFundoUniversoSeVisivel, 120);	// Redesenha 120 ms depois do último redimensionamento (ou anota que ficou para depois, no modo Lista)
});