/* Planetas desenhados por script (sem arquivos de imagem): cada anotação ganha um planeta realista. A cor do planeta decide a "família" (rochoso, gasoso, com anéis, oceano, verde ou gelado) e a vaga do planeta no sistema (1ª, 2ª...) sorteia os detalhes, então o planeta de cada vaga é sempre igual. A superfície é "pintada" num canvas, ponto a ponto, como uma esfera iluminada (ruído 3D, nuvens, crateras) e entra no SVG como imagem gerada na hora; os anéis são vetoriais (usa util.js e as CORES_PLANETAS do sistemas.js) */

/* ---------- Constantes ---------- */
// Família de cada cor, na mesma ordem das CORES_PLANETAS do sistemas.js (areia, azul, ferrugem, verde, ocre e lilás)
const PL_FAMILIAS = ["aneis", "oceano", "rochoso", "verde", "gasoso", "gelado"];	// Uma família por cor
const PL_MARGEM = 1.18;													// A imagem é 18% maior que o planeta (sobra espaço para o brilho da atmosfera)
const PL_PIXELS_POR_UNIDADE = 2.5;										// Pixels da imagem por unidade do mapa (nitidez, mesmo com a tela ampliada)
const PL_LADO_MINIMO = 120;												// Menor lado de imagem, em pixels
const PL_LADO_MAXIMO = 240;												// Maior lado de imagem, em pixels
const PL_CACHE_MAXIMO = 60;												// Quantas texturas ficam guardadas para reaproveitar
const PL_LUZ = [-0.55, -0.5, 0.67];										// Direção de onde vem a luz (canto superior esquerdo, de frente)
const PL_BRANCO = [255, 255, 255];										// Alvo da mistura para clarear uma cor
const PL_PRETO = [0, 0, 0];												// Alvo da mistura para escurecer uma cor
// Atmosfera das famílias que têm: cor do brilho, força na borda do planeta, força do halo de fora e quão rápido o halo some
const PL_ATMOSFERAS = {
	oceano: { cor: [140, 188, 255], borda: 0.7, halo: 0.55, queda: 15 },	// Azul brilhante
	verde: { cor: [150, 228, 190], borda: 0.55, halo: 0.4, queda: 17 }	// Verde-água mais discreto
};
// Quantas crateras cada família tem
const PL_CRATERAS = { rochoso: 14, gelado: 18, aneis: 0, oceano: 0, verde: 0, gasoso: 0 };	// Só mundos sólidos e secos têm crateras
const plCache = new Map();												// Texturas prontas (endereço da imagem) por planeta, para não gerar de novo
let plGeracaoDaFila = 0;												// Número da fila de pintura atual (uma fila nova cancela a antiga)

/* ---------- Funções de apoio ---------- */
// Função que mistura uma cor "#rrggbb" com outra cor (três números) e devolve o texto da cor pronta para o SVG
function misturarCor(hex, alvo, quanto) {
	const rgb = hexParaRgb(hex);										// Cor original como três números (função do util.js)
	const mistura = rgb.map(function (valor, i) { return Math.round(valor * (1 - quanto) + alvo[i] * quanto); });	// Mistura cada canal com o alvo
	return `rgb(${mistura[0]} ${mistura[1]} ${mistura[2]})`;			// Texto da cor pronta para o SVG
}

// Função que arredonda um número para três casas e o devolve como texto (o SVG não fica cheio de casas decimais)
function plN(numero) {
	return String(Math.round(numero * 1000) / 1000);					// Arredonda e vira texto
}

// Função que transforma o texto de semente recebido (hoje "vaga-" e o número da vaga; antes, o id da anotação) numa semente bem misturada (textos parecidos dão sequências bem diferentes)
function plSemente(id) {
	let h = numeroDoId(String(id));										// Número do id (função do util.js)
	h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;					// Primeira mistura de bits
	h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;					// Segunda mistura de bits
	return (h ^ (h >>> 16)) >>> 0;										// Semente final (inteiro de 32 bits sem sinal)
}

// Função que devolve um número de 0 a 1 que sobe devagar entre a e b (0 antes de a, 1 depois de b, curva suave no meio)
function plSuave(a, b, x) {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));				// Posição entre a e b, presa de 0 a 1
	return t * t * (3 - 2 * t);											// Curva suave
}

// Função que cria um degradê circular com as paradas recebidas: cada parada é [posição, cor, opacidade]
function plDegrade(id, atributos, paradas) {
	const degrade = elementoSvg("radialGradient", Object.assign({ id: id }, atributos));	// Degradê com o id e os atributos recebidos
	// Para cada parada, cria um <stop> dentro do degradê
	paradas.forEach(function (parada) {
		degrade.appendChild(elementoSvg("stop", { offset: parada[0], "stop-color": parada[1], "stop-opacity": parada[2] }));	// Cor e opacidade naquela posição
	});
	return degrade;														// Devolve o degradê pronto
}

/* ---------- Ruído 3D ---------- */
// Direções usadas pelo ruído (12 vetores, três números cada)
const PL_GRADIENTES = new Int8Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]);	// Vetores do ruído de Perlin

// Função que cria um ruído 3D suave e previsível (ruído de Perlin): dado (x, y, z), devolve um número entre -1 e 1; pontos próximos dão valores próximos, o que faz manchas orgânicas
function plCriarRuido(semente) {
	const sorteio = criarSorteador(semente);							// Sorteador previsível (função do util.js)
	const base = [];													// Números de 0 a 255, que serão embaralhados
	for (let i = 0; i < 256; i++) { base.push(i); }						// Preenche a lista
	// Embaralha a lista (cada semente dá uma ordem diferente, e por isso um planeta diferente)
	for (let i = 255; i > 0; i--) {
		const j = Math.floor(sorteio() * (i + 1));						// Posição sorteada
		const guardado = base[i];										// Guarda o valor da posição i
		base[i] = base[j];												// Põe nela o valor sorteado
		base[j] = guardado;												// E devolve o guardado à outra posição
	}
	const perm = new Uint8Array(512);									// A lista embaralhada duas vezes seguidas (evita contas de módulo)
	for (let i = 0; i < 512; i++) { perm[i] = base[i & 255]; }			// Copia a lista duas vezes
	const grade = function (h, x, y, z) {
		const g = (h % 12) * 3;											// Escolhe um dos 12 vetores
		return PL_GRADIENTES[g] * x + PL_GRADIENTES[g + 1] * y + PL_GRADIENTES[g + 2] * z;	// Produto escalar do vetor com a posição
	};
	const mistura = function (t, a, b) { return a + t * (b - a); };		// Mistura linear entre a e b
	const curva = function (t) { return t * t * t * (t * (t * 6 - 15) + 10); };	// Curva suave do ruído de Perlin
	// Função devolvida: o ruído em si
	return function (x, y, z) {
		const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);	// Cubo da grade onde o ponto está
		const xi = X & 255, yi = Y & 255, zi = Z & 255;					// Posição do cubo dentro da lista
		x -= X; y -= Y; z -= Z;											// Posição dentro do cubo (0 a 1)
		const u = curva(x), v = curva(y), w = curva(z);					// Pesos suaves de cada eixo
		const a = perm[xi] + yi, aa = perm[a] + zi, ab = perm[a + 1] + zi;	// Índices dos cantos de trás
		const b = perm[xi + 1] + yi, ba = perm[b] + zi, bb = perm[b + 1] + zi;	// Índices dos cantos da frente
		return mistura(w,
			mistura(v, mistura(u, grade(perm[aa], x, y, z), grade(perm[ba], x - 1, y, z)), mistura(u, grade(perm[ab], x, y - 1, z), grade(perm[bb], x - 1, y - 1, z))),
			mistura(v, mistura(u, grade(perm[aa + 1], x, y, z - 1), grade(perm[ba + 1], x - 1, y, z - 1)), mistura(u, grade(perm[ab + 1], x, y - 1, z - 1), grade(perm[bb + 1], x - 1, y - 1, z - 1))));	// Mistura os 8 cantos do cubo
	};
}

// Função que soma várias "camadas" de ruído (cada uma com o dobro de detalhes e metade da força): dá relevo de grande e de pequena escala juntos
function plFbm(ruido, x, y, z, oitavas) {
	let soma = 0, forca = 0.5, escala = 1;								// Resultado, força e escala da camada atual
	// Soma cada camada
	for (let i = 0; i < oitavas; i++) {
		soma += forca * ruido(x * escala, y * escala, z * escala);		// Camada atual
		escala *= 2.03;													// A próxima tem mais detalhes
		forca *= 0.5;													// E menos força
	}
	return soma;														// Resultado (de uns -0.9 a 0.9)
}

/* ---------- Cores ---------- */
// Função que devolve os tons de uma cor: escuro, sombra, médio, claro e brilho (cada um com três números)
function plTons(hex) {
	const base = hexParaRgb(hex);										// Cor original (função do util.js)
	const para = function (alvo, quanto) { return base.map(function (v, i) { return v * (1 - quanto) + alvo[i] * quanto; }); };	// Mistura a cor com um alvo
	return { escuro: para(PL_PRETO, 0.62), sombra: para(PL_PRETO, 0.38), medio: base, claro: para(PL_BRANCO, 0.45), brilho: para(PL_BRANCO, 0.78) };	// Os cinco tons
}

// Função que coloca em S a mistura das cores a e b (t = 0 dá a, t = 1 dá b)
function plMisturarEm(S, a, b, t) {
	S.r = a[0] + (b[0] - a[0]) * t;										// Vermelho
	S.g = a[1] + (b[1] - a[1]) * t;										// Verde
	S.b = a[2] + (b[2] - a[2]) * t;										// Azul
}

/* ---------- Crateras ---------- */
// Função que cria a lista de crateras: pontos sorteados na esfera, cada um com um raio (mais crateras pequenas do que grandes)
function plSortearCrateras(sorteio, quantidade) {
	const lista = [];													// Crateras sorteadas
	// Sorteia cada cratera
	for (let i = 0; i < quantidade; i++) {
		const z = sorteio() * 2 - 1;									// Altura do ponto na esfera (distribuição uniforme)
		const angulo = sorteio() * 2 * Math.PI;							// Direção em volta do eixo
		const anel = Math.sqrt(1 - z * z);								// Raio do círculo naquela altura
		lista.push({ x: anel * Math.cos(angulo), y: anel * Math.sin(angulo), z: z, r: 0.06 + sorteio() * sorteio() * 0.3 });	// Posição e raio da cratera
	}
	return lista;														// Devolve a lista
}

// Função que calcula quanto as crateras clareiam ou escurecem um ponto (negativo = mais escuro): fundo mais escuro, borda clara e o lado voltado para a luz em sombra
function plSombraDasCrateras(lista, x, y, z, luz) {
	let soma = 0;														// Efeito somado de todas as crateras
	// Para cada cratera
	for (let i = 0; i < lista.length; i++) {
		const k = lista[i];												// Cratera atual
		const dx = x - k.x, dy = y - k.y, dz = z - k.z;					// Vetor do centro da cratera até o ponto
		const q = Math.sqrt(dx * dx + dy * dy + dz * dz) / k.r;			// Distância em raios da cratera (menos de 1 = dentro)
		if (q > 1.4) { continue; }										// Longe demais, não afeta
		const borda = 0.2 * Math.exp(-((q - 1) / 0.13) * ((q - 1) / 0.13));	// Anel claro na borda
		if (q < 1) {
			const lado = (dx * luz[0] + dy * luz[1] + dz * luz[2]) / k.r;	// Positivo no lado voltado para a luz
			soma += -0.16 * (1 - q * q) - 0.32 * lado * (1 - q * q) + borda;	// Fundo escuro, parede do lado da luz em sombra e a outra parede iluminada
		} else {
			soma += borda;												// Fora da cratera só o anel claro
		}
	}
	return soma;														// Efeito total
}

/* ---------- Superfícies (uma por família) ---------- */
// Cada função recebe S (onde devolve a cor r, g, b e o brilho espelhado "esp"), o ponto (x, y, z) no planeta (esfera de raio 1) e o contexto c
// Função que pinta o mar, a terra, o gelo dos polos e as nuvens de um mundo com água (oceano e verde usam esta, com cores diferentes)
function plMundoComAgua(S, x, y, z, c, cores) {
	const h = plFbm(c.ruido, x * 1.5 + 3, y * 1.5, z * 1.5, 5);			// Altura do terreno
	const terra = plSuave(c.nivel, c.nivel + 0.035, h);					// 0 no mar e 1 na terra (costa suave)
	const fundo = plSuave(-0.3, c.nivel + 0.1, h);						// Quanto mais raso, mais claro o mar
	plMisturarEm(S, cores.fundo, cores.raso, fundo);					// Cor do mar
	// Na terra, mistura verde, areia e marrom conforme o relevo e a latitude
	if (terra > 0) {
		const manchas = plFbm(c.ruido, x * 4 + 9, y * 4, z * 4, 3);		// Variação de cor da terra
		const seca = plSuave(-0.1, 0.25, manchas + (0.5 - Math.abs(y)) * 0.5);	// Mais seco perto do equador
		const terraCor = [cores.mata[0] + (cores.deserto[0] - cores.mata[0]) * seca, cores.mata[1] + (cores.deserto[1] - cores.mata[1]) * seca, cores.mata[2] + (cores.deserto[2] - cores.mata[2]) * seca];	// Entre mata e deserto
		const altura = plSuave(0.12, 0.4, h);							// Montanhas ficam mais escuras e acinzentadas
		plMisturarEm(S, [S.r, S.g, S.b], [terraCor[0] * (1 - 0.3 * altura) + 40 * altura, terraCor[1] * (1 - 0.3 * altura) + 40 * altura, terraCor[2] * (1 - 0.3 * altura) + 40 * altura], terra);	// Põe a terra por cima do mar
	}
	// Gelo nos polos (a borda tem um pouco de ruído)
	const gelo = plSuave(0.8, 0.9, Math.abs(y) + plFbm(c.ruido, x * 5, y * 5, z * 5, 2) * 0.12);	// Quanto o ponto está num polo
	plMisturarEm(S, [S.r, S.g, S.b], [238, 244, 250], gelo);			// Branco azulado no gelo
	// Nuvens: ruído deformado por outro ruído, o que cria os redemoinhos
	const a = plFbm(c.ruido, x * 1.2 + 7, y * 1.2, z * 1.2, 3);			// Deformação
	const n = plFbm(c.ruido, x * 2.4 + a * 1.4, y * 2.4 * 1.25 + a * 1.4, z * 2.4 + a * 1.4, 5);	// Densidade das nuvens
	const nuvem = plSuave(cores.limiar, cores.limiar + 0.34, n) * cores.nuvem;	// 0 sem nuvem e 1 nuvem cheia
	plMisturarEm(S, [S.r, S.g, S.b], [247, 249, 252], nuvem);			// Nuvens brancas
	S.esp = (1 - terra) * (1 - nuvem) * (1 - gelo);						// Só o mar limpo reflete a luz
}

// Superfície do oceano: mar azul, continentes verdes e areia, polos brancos e muitas nuvens (um mundo como a Terra)
function plSuperficieOceano(S, x, y, z, c) {
	plMundoComAgua(S, x, y, z, c, { fundo: [c.tons.escuro[0] * 0.55, c.tons.escuro[1] * 0.75, c.tons.escuro[2] * 1.2], raso: c.tons.medio.map(function (v) { return v * 0.86; }), mata: [86, 128, 66], deserto: [186, 166, 116], limiar: 0.04, nuvem: 0.94 });	// Mar na cor do planeta e terra verde e areia
}

// Superfície verde: um mundo de mares esverdeados, terra escura, desertos claros e poucas nuvens
function plSuperficieVerde(S, x, y, z, c) {
	plMundoComAgua(S, x, y, z, c, { fundo: [c.tons.escuro[0] * 0.9, c.tons.escuro[1] * 1.15, c.tons.escuro[2] * 0.95], raso: c.tons.medio, mata: [52, 92, 54], deserto: [206, 196, 140], limiar: 0.12, nuvem: 0.8 });	// Mar verde e terra escura e clara
}

// Superfície rochosa: planície avermelhada, manchas escuras largas, crateras e calotas de gelo nos polos (um mundo como Marte)
function plSuperficieRochosa(S, x, y, z, c) {
	const g = plFbm(c.ruido, x * 2 + 1, y * 2, z * 2, 5);				// Relevo em grande escala
	const escuro = plSuave(-0.05, 0.3, g);								// Onde o terreno é mais escuro
	plMisturarEm(S, c.tons.medio, c.tons.escuro, escuro * 0.9);			// Do tom da cor ao marrom escuro
	const poeira = plFbm(c.ruido, x * 9, y * 9, z * 9, 2);				// Grãos finos
	const variacao = 1 + poeira * 0.35;									// Escurece ou clareia um pouco cada ponto
	S.r *= variacao; S.g *= variacao; S.b *= variacao;					// Aplica a variação
	const gelo = plSuave(0.86, 0.94, Math.abs(y) + plFbm(c.ruido, x * 6, y * 6, z * 6, 2) * 0.1);	// Calota de gelo nos polos
	plMisturarEm(S, [S.r, S.g, S.b], [236, 228, 224], gelo * 0.85);		// Calota esbranquiçada
	const crateras = 1 + plSombraDasCrateras(c.crateras, x, y, z, c.luzNoObjeto);	// Efeito das crateras
	S.r *= crateras; S.g *= crateras; S.b *= crateras;					// Aplica as crateras
}

// Superfície gasosa: faixas deformadas por redemoinhos e, às vezes, uma grande mancha de tempestade (um planeta como Júpiter)
function plSuperficieGasosa(S, x, y, z, c) {
	const deforma = plFbm(c.ruido, x * 1.3, y * 0.7, z * 1.3, 4);		// Deforma as faixas, criando os redemoinhos
	const faixa = 0.5 + 0.5 * Math.sin(y * 7 + deforma * 4.2);			// Faixas largas (de 0 a 1)
	const fino = 0.5 + 0.5 * Math.sin(y * 26 + deforma * 6);			// Listras finas
	const turbulencia = plFbm(c.ruido, x * 3.2 + deforma * 2.4, y * 9, z * 3.2 + deforma * 2.4, 3);	// Detalhe em volta dos redemoinhos
	const t = Math.min(1, Math.max(0, 0.55 * faixa + 0.15 * fino + 0.55 * turbulencia + 0.1));	// Mistura tudo num número de 0 a 1
	plMisturarEm(S, [c.tons.medio[0] * 0.78, c.tons.medio[1] * 0.52, c.tons.medio[2] * 0.34], c.tons.brilho, t);	// Das faixas escuras e quentes às claras
	// Grande mancha (só nos planetas sorteados para ter uma)
	if (c.mancha) {
		const dx = (x - c.mancha.x) / 0.3, dy = (y - c.mancha.y) / 0.17;	// Distância até o centro da mancha, em tamanhos da mancha
		const q = dx * dx + dy * dy;									// Menos de 1 = dentro
		if (q < 1.6) {
			const dentro = 1 - plSuave(0.6, 1.6, q);					// Opacidade da mancha (some nas bordas)
			plMisturarEm(S, [S.r, S.g, S.b], [196, 92, 62], dentro * (0.7 + 0.3 * turbulencia));	// Mancha avermelhada
		}
	}
}

// Superfície com anéis: faixas largas e discretas, bem suaves (um planeta como Saturno)
function plSuperficieComAneis(S, x, y, z, c) {
	const deforma = plFbm(c.ruido, x * 1.4, y * 0.5, z * 1.4, 3);		// Deforma de leve as faixas
	const faixa = 0.5 + 0.5 * Math.sin(y * 9 + deforma * 2.4);			// Faixas largas
	const fino = 0.5 + 0.5 * Math.sin(y * 33 + deforma * 3);			// Listras finas
	const t = 0.52 * faixa + 0.2 * fino + 0.28 * (0.5 + deforma);		// Mistura num número de 0 a 1
	plMisturarEm(S, c.tons.sombra, c.tons.brilho, Math.min(1, Math.max(0, t)));	// Tons cremes suaves
}

// Superfície gelada: gelo claro, rachaduras, crateras com borda brilhante e calotas nos polos (uma lua de gelo)
function plSuperficieGelada(S, x, y, z, c) {
	const fino = plFbm(c.ruido, x * 10, y * 10, z * 10, 2);				// Grão do gelo
	const largo = plFbm(c.ruido, x * 2.2 + 4, y * 2.2, z * 2.2, 4);		// Manchas largas de tom diferente
	plMisturarEm(S, c.tons.medio, c.tons.brilho, plSuave(-0.25, 0.3, largo) * 0.7 + fino * 0.3);	// Gelo mais ou menos claro
	const rachadura = 1 - plSuave(0, 0.02, Math.abs(plFbm(c.ruido, x * 3.2 + 11, y * 3.2, z * 3.2, 3)));	// Linhas onde o ruído cruza o zero (rachaduras)
	plMisturarEm(S, [S.r, S.g, S.b], c.tons.escuro, rachadura * 0.32);	// Rachaduras mais escuras
	const gelo = plSuave(0.84, 0.93, Math.abs(y));						// Calotas nos polos
	plMisturarEm(S, [S.r, S.g, S.b], [244, 244, 252], gelo * 0.8);		// Brancas
	const crateras = 1 + plSombraDasCrateras(c.crateras, x, y, z, c.luzNoObjeto) * 1.15;	// Efeito das crateras
	S.r *= crateras; S.g *= crateras; S.b *= crateras;					// Aplica as crateras
}

// Qual função pinta cada família
const PL_SUPERFICIES = { aneis: plSuperficieComAneis, oceano: plSuperficieOceano, rochoso: plSuperficieRochosa, verde: plSuperficieVerde, gasoso: plSuperficieGasosa, gelado: plSuperficieGelada };	// Nome da família → função

/* ---------- Textura ---------- */
// Função que pinta a esfera inteira num canvas e devolve o endereço da imagem (data URL). Cada ponto do disco vira um ponto da esfera, recebe a cor da superfície e a luz do canto superior esquerdo
function plGerarTextura(familia, cor, id, lado) {
	const sorteio = criarSorteador(plSemente(id));						// Sorteador sempre igual para o mesmo id
	for (let i = 0; i < 3; i++) { sorteio(); }							// Descarta os primeiros números (os mais "previsíveis")
	const inclinacao = (sorteio() - 0.5) * 0.9;							// Inclinação do eixo do planeta, em radianos
	const giro = (sorteio() - 0.5) * 2 * Math.PI * (familia === "gasoso" ? 0.18 : 1);	// Rotação sobre o eixo (o gasoso fica de frente para a mancha aparecer)
	const cosI = Math.cos(inclinacao), senI = Math.sin(inclinacao);		// Seno e cosseno da inclinação
	const cosG = Math.cos(giro), senG = Math.sin(giro);					// Seno e cosseno do giro
	// Função que leva um vetor da tela para o planeta (gira pela inclinação e depois pelo giro)
	const paraOPlaneta = function (x, y, z) {
		const x1 = x * cosI - y * senI, y1 = x * senI + y * cosI;		// Inclina o eixo
		return [x1 * cosG + z * senG, y1, -x1 * senG + z * cosG];		// Gira em volta do eixo
	};
	const c = {															// Tudo o que as superfícies usam
		ruido: plCriarRuido(Math.floor(sorteio() * 4294967296)),		// Ruído exclusivo deste planeta
		tons: plTons(cor),												// Tons da cor do planeta
		crateras: plSortearCrateras(sorteio, PL_CRATERAS[familia] || 0),	// Crateras (lista vazia nas famílias sem crateras)
		nivel: -0.02 + sorteio() * 0.12,								// Nível do mar (quanto maior, menos terra)
		mancha: sorteio() < 0.7 ? { x: -0.15 + sorteio() * 0.5, y: 0.1 + sorteio() * 0.35 } : null,	// Grande mancha (gasosos): posição no planeta, ou nenhuma
		luzNoObjeto: paraOPlaneta(PL_LUZ[0], PL_LUZ[1], PL_LUZ[2])		// A luz vista do planeta (as crateras precisam dela)
	};
	const superficie = PL_SUPERFICIES[familia];							// Função que pinta esta família
	const atmosfera = PL_ATMOSFERAS[familia] || null;					// Atmosfera da família (ou nada)
	const canvas = document.createElement("canvas");					// Tela de desenho fora da página
	canvas.width = lado; canvas.height = lado;							// Quadrada
	const pincel = canvas.getContext("2d");								// Pincel
	const imagem = pincel.createImageData(lado, lado);					// Pontos da imagem, que preenchemos um a um
	const dados = imagem.data;											// Lista de números: vermelho, verde, azul e opacidade de cada ponto
	const raioEmPixels = lado / 2 / PL_MARGEM;							// Raio do planeta em pixels
	const centro = lado / 2;											// Centro da imagem
	const comprimentoLuz = Math.sqrt(PL_LUZ[0] * PL_LUZ[0] + PL_LUZ[1] * PL_LUZ[1]);	// Tamanho da luz no plano da tela (para normalizar)
	const luzX = PL_LUZ[0] / comprimentoLuz, luzY = PL_LUZ[1] / comprimentoLuz;	// Direção da luz na tela (para o brilho do halo)
	const metadeX = PL_LUZ[0], metadeY = PL_LUZ[1], metadeZ = PL_LUZ[2] + 1;	// Meio caminho entre a luz e quem olha (para o reflexo)
	const tamanhoMeio = Math.sqrt(metadeX * metadeX + metadeY * metadeY + metadeZ * metadeZ);	// Tamanho do vetor do meio
	const S = { r: 0, g: 0, b: 0, esp: 0 };								// Cor e brilho do ponto atual
	// Para cada linha e cada coluna da imagem
	for (let j = 0; j < lado; j++) {
		const dy = (j + 0.5 - centro) / raioEmPixels;					// Altura do ponto em raios do planeta (para baixo é positivo)
		for (let i = 0; i < lado; i++) {
			const dx = (i + 0.5 - centro) / raioEmPixels;				// Posição lateral em raios do planeta
			const d = Math.sqrt(dx * dx + dy * dy);						// Distância até o centro
			const k = (j * lado + i) * 4;								// Posição do ponto na lista de números
			// Brilho da atmosfera fora do planeta (mais forte do lado da luz)
			let halo = 0;												// Opacidade do halo neste ponto
			if (atmosfera && d > 0.97) {
				halo = Math.exp(-Math.max(0, d - 1) * atmosfera.queda) * atmosfera.halo * (0.2 + 0.8 * Math.max(0, d > 0 ? (dx * luzX + dy * luzY) / d : 0));	// Some rápido com a distância e é mais forte do lado da luz
			}
			if (d > 1 + 1.5 / raioEmPixels) {
				// Fora do planeta: só o halo, se houver
				if (halo > 0.004) {
					dados[k] = atmosfera.cor[0]; dados[k + 1] = atmosfera.cor[1]; dados[k + 2] = atmosfera.cor[2];	// Cor do halo
					dados[k + 3] = Math.round(halo * 255);				// Opacidade do halo
				}
				continue;												// Vai para o próximo ponto
			}
			// Ponto na esfera: normal (para onde a superfície aponta), presa ao disco nas bordas
			const nx = d > 1 ? dx / d : dx, ny = d > 1 ? dy / d : dy;	// Componentes laterais da normal
			const nz = d > 1 ? 0 : Math.sqrt(1 - d * d);				// Quanto a superfície aponta para quem olha
			const x1 = nx * cosI - ny * senI, y1 = nx * senI + ny * cosI;	// Leva o ponto para o planeta: inclina o eixo
			const px = x1 * cosG + nz * senG, py = y1, pz = -x1 * senG + nz * cosG;	// E gira em volta do eixo
			S.esp = 0;													// Sem reflexo, a menos que a superfície diga o contrário
			superficie(S, px, py, pz, c);								// A superfície escolhe a cor do ponto
			// Luz: quanto a superfície está virada para a luz
			const luz = nx * PL_LUZ[0] + ny * PL_LUZ[1] + nz * PL_LUZ[2];	// De -1 (de costas) a 1 (de frente para a luz)
			const claridade = 0.12 + 0.95 * plSuave(-0.22, 0.88, luz);	// Sombra suave: o lado escuro nunca fica totalmente preto
			let r = S.r * claridade, g = S.g * claridade, b = S.b * claridade;	// Cor com a luz aplicada
			// Luz refletida do espaço no lado escuro (tom azulado bem fraco)
			const sombra = 1 - plSuave(-0.22, 0.5, luz);				// Quanto o ponto está na sombra
			r += 6 * sombra; g += 10 * sombra; b += 20 * sombra;		// Pequeno brilho azulado
			// Reflexo do mar (um ponto brilhante, só onde a superfície for espelhada)
			if (S.esp > 0) {
				const meioNormal = (nx * metadeX + ny * metadeY + nz * metadeZ) / tamanhoMeio;	// Quanto a superfície aponta para o meio caminho entre a luz e quem olha
				const reflexo = Math.pow(Math.max(0, meioNormal), 110) * 0.28 * S.esp * 255;	// Brilho concentrado e discreto
				r += reflexo; g += reflexo; b += reflexo;				// Soma o reflexo
			}
			// Brilho da atmosfera na borda do planeta (do lado iluminado)
			if (atmosfera) {
				const borda = Math.pow(1 - nz, 2.8) * atmosfera.borda * (0.25 + 0.75 * plSuave(-0.3, 0.8, luz));	// Mais forte perto da borda
				r = r * (1 - borda) + atmosfera.cor[0] * borda; g = g * (1 - borda) + atmosfera.cor[1] * borda; b = b * (1 - borda) + atmosfera.cor[2] * borda;	// Mistura a cor da atmosfera
			}
			// Opacidade: 1 dentro do planeta e uma borda suave de um pixel (sem serrilhado)
			const dentro = Math.min(1, Math.max(0, (1 - d) * raioEmPixels + 0.5));	// Quanto do ponto está dentro do planeta
			const alfa = dentro + (1 - dentro) * halo;					// Planeta por cima do halo
			dados[k] = Math.min(255, Math.max(0, (r * dentro + (atmosfera ? atmosfera.cor[0] : 0) * halo * (1 - dentro)) / (alfa || 1)));	// Vermelho
			dados[k + 1] = Math.min(255, Math.max(0, (g * dentro + (atmosfera ? atmosfera.cor[1] : 0) * halo * (1 - dentro)) / (alfa || 1)));	// Verde
			dados[k + 2] = Math.min(255, Math.max(0, (b * dentro + (atmosfera ? atmosfera.cor[2] : 0) * halo * (1 - dentro)) / (alfa || 1)));	// Azul
			dados[k + 3] = Math.round(alfa * 255);						// Opacidade
		}
	}
	pincel.putImageData(imagem, 0, 0);									// Põe os pontos no canvas
	return canvas.toDataURL("image/png");								// Devolve o endereço da imagem pronta
}

/* ---------- Anéis (vetoriais) ---------- */
// Função que devolve o caminho de meio anel (de cima ou de baixo) entre os raios externo e interno, com a razão entre a altura e a largura da elipse
function plMeioAnel(raioExterno, raioInterno, razao, parte) {
	const alturaExterna = raioExterno * razao;							// Altura da elipse de fora
	const alturaInterna = raioInterno * razao;							// Altura da elipse de dentro
	if (parte === "cima") {
		return `M${-raioExterno} 0A${raioExterno} ${plN(alturaExterna)} 0 0 1 ${raioExterno} 0L${raioInterno} 0A${raioInterno} ${plN(alturaInterna)} 0 0 0 ${-raioInterno} 0Z`;	// Metade de trás (passa atrás do planeta)
	}
	return `M${raioExterno} 0A${raioExterno} ${plN(alturaExterna)} 0 0 1 ${-raioExterno} 0L${-raioInterno} 0A${raioInterno} ${plN(alturaInterna)} 0 0 0 ${raioInterno} 0Z`;	// Metade da frente (passa na frente do planeta)
}

// Função que desenha os anéis (duas faixas com um vão no meio) inclinados: a metade de trás vai para o grupo de trás e a da frente para o da frente
function plAneis(c, cor, graus, razao, intensidade) {
	// Faixas: [raio interno, raio externo, opacidade]
	const faixas = [[1.36, 1.6, 0.7 * intensidade], [1.68, 1.95, 0.46 * intensidade]];	// Anel de dentro (mais forte) e de fora (mais fraco)
	// Para cada faixa, uma metade atrás do planeta e outra na frente
	faixas.forEach(function (faixa, i) {
		["cima", "baixo"].forEach(function (parte) {
			const caminho = elementoSvg("path", { d: plMeioAnel(faixa[1], faixa[0], razao, parte), fill: misturarCor(cor, PL_BRANCO, i === 0 ? 0.32 : 0.2), opacity: plN(faixa[2]), transform: `rotate(${plN(graus)})` });	// Meio anel inclinado
			(parte === "cima" ? c.atras : c.frente).appendChild(caminho);	// A de cima fica atrás do planeta; a de baixo, na frente
		});
	});
	c.extensao = Math.max(c.extensao, 1.95);							// A área clicável precisa cobrir os anéis
}

/* ---------- Montagem ---------- */
// Função que guarda uma textura pronta no cache, descartando a mais antiga quando passa do limite
function plGuardarNoCache(chave, endereco) {
	plCache.set(chave, endereco);										// Guarda a textura
	// Passou do limite: tira a mais antiga (o Map lembra a ordem em que as chaves entraram)
	if (plCache.size > PL_CACHE_MAXIMO) {
		plCache.delete(plCache.keys().next().value);					// Remove a primeira da lista
	}
}

// Função que cria um planeta completo. Devolve { defs, camadas, extensao, pintar }: defs vai para o <defs> do SVG; camadas são os elementos, do fundo para a frente, para colocar no grupo do planeta; extensao diz quantos raios a área clicável deve cobrir (anéis passam do corpo); pintar gera a textura (demora alguns milissegundos, por isso é chamada à parte, em fila)
function criarPlanetaSvg(id, cor, raio) {
	const sorteio = criarSorteador(plSemente(id));						// Sorteador sempre igual para o mesmo id (a textura usa outro, com a mesma semente)
	for (let i = 0; i < 3; i++) { sorteio(); }							// Descarta os primeiros números
	const indice = CORES_PLANETAS.indexOf(cor);							// Posição da cor na lista de cores (sistemas.js)
	const familia = PL_FAMILIAS[indice >= 0 ? indice : numeroDoId(String(id)) % PL_FAMILIAS.length];	// Família da cor (se a cor for desconhecida, o id escolhe)
	const defs = [];													// Degradês deste planeta
	const grade = `scale(${plN(raio)})`;								// Os anéis usam raio 1; esta escala os leva ao tamanho do planeta
	const c = {															// Camadas de anéis e o quanto a área clicável precisa cobrir
		atras: elementoSvg("g", { class: "atras", transform: grade }),	// Grupo desenhado atrás do planeta (anéis de trás)
		frente: elementoSvg("g", { class: "frente", transform: grade }),	// Grupo desenhado na frente do planeta (anéis da frente)
		extensao: 1														// Área clicável, em raios
	};
	// Anéis: sempre na família "aneis" e, às vezes, na gelada
	if (familia === "aneis") {
		plAneis(c, cor, -(10 + sorteio() * 12), 0.26 + sorteio() * 0.12, 1);	// Anéis bem visíveis
	} else if (familia === "gelado" && sorteio() < 0.4) {
		plAneis(c, cor, -(8 + sorteio() * 16), 0.3, 0.55);				// Anel fraco
	}
	// Esfera de base: o mesmo degradê de antes; aparece até a textura ficar pronta (e serve de plano B se algo falhar)
	const idEsfera = "pl-esfera-" + id;									// Id do degradê da esfera
	defs.push(plDegrade(idEsfera, { cx: "0.5", cy: "0.5", r: "0.5", fx: "0.35", fy: "0.3" }, [["0", misturarCor(cor, PL_BRANCO, 0.45), "1"], ["0.55", cor, "1"], ["1", misturarCor(cor, PL_PRETO, 0.55), "1"]]));	// Centro claro, meio na cor do planeta, borda escura
	const corpo = elementoSvg("circle", { class: "corpo", r: plN(raio), fill: `url(#${idEsfera})` });	// Corpo do planeta (a tela do Sistema alinha o cartão de nome por ele)
	// Imagem da textura, um pouco maior que o planeta (sobra para o brilho da atmosfera); só ganha o endereço quando a textura fica pronta
	const lado = Math.min(PL_LADO_MAXIMO, Math.max(PL_LADO_MINIMO, Math.round(2 * raio * PL_PIXELS_POR_UNIDADE * PL_MARGEM)));	// Lado da imagem em pixels, de acordo com o tamanho do planeta
	const metade = raio * PL_MARGEM;									// Meia largura da imagem, em unidades do mapa
	const textura = elementoSvg("image", { class: "textura", x: plN(-metade), y: plN(-metade), width: plN(2 * metade), height: plN(2 * metade), "pointer-events": "none", "aria-hidden": "true" });	// <image> que ainda não tem endereço
	const chave = `${id}|${cor}|${lado}`;								// Identifica esta textura no cache
	// Põe o endereço na imagem e a mostra
	const mostrar = function (endereco) {
		textura.setAttribute("href", endereco);							// Endereço da imagem gerada
		textura.classList.add("pronta");								// O CSS faz a imagem aparecer devagar
	};
	if (plCache.has(chave)) { mostrar(plCache.get(chave)); }			// Já foi gerada antes: aparece na hora, sem esperar
	const aro = elementoSvg("circle", { class: "aro", r: plN(raio), fill: "none" });	// Contorno invisível: o CSS o acende quando o planeta recebe o foco do teclado
	const camadas = [];													// Elementos, do fundo para a frente
	if (c.atras.hasChildNodes()) { camadas.push(c.atras); }				// Só entra se tiver algo (anéis de trás)
	camadas.push(corpo, textura);										// Corpo e textura
	if (c.frente.hasChildNodes()) { camadas.push(c.frente); }			// Só entra se tiver algo (anéis da frente)
	camadas.push(aro);													// O contorno de foco fica por cima de tudo
	// Função que gera a textura (se ainda não existe) e a mostra
	const pintar = function () {
		if (textura.classList.contains("pronta")) { return; }			// Já está pintada
		const endereco = plGerarTextura(familia, cor, id, lado);		// Pinta a esfera (leva alguns milissegundos)
		plGuardarNoCache(chave, endereco);								// Guarda para as próximas vezes
		mostrar(endereco);												// Mostra
	};
	return { defs: defs, camadas: camadas, extensao: c.extensao, pintar: pintar, textura: textura, familia: familia };	// Devolve o planeta montado
}

// Função que pinta os planetas da lista um por vez, deixando o navegador respirar entre um e outro (a tela não trava; os planetas vão aparecendo). Uma lista nova cancela a anterior
function pintarPlanetasEmFila(lista) {
	const geracao = ++plGeracaoDaFila;									// Número desta fila
	let posicao = 0;													// Próximo planeta a pintar
	// Função que pinta o próximo planeta e se agenda de novo
	const proximo = function () {
		if (geracao !== plGeracaoDaFila || posicao >= lista.length) { return; }	// Fila cancelada ou terminada
		try { lista[posicao++](); } catch (erro) { /* plano B: o planeta fica com a esfera de base */ }	// Pinta um (se falhar, segue com o próximo)
		setTimeout(proximo, 0);											// Dá a vez ao navegador e continua
	};
	setTimeout(proximo, 0);												// Começa
}