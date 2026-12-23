/* Desenha os sistemas solares (miniaturas) da galáxia mostrada, cada um num ponto dos braços da espiral: estrela luminosa, órbitas e planetas com volume; os cartões com os nomes e as retas que os ligam aos sistemas são do cartoes-galaxia.js (usa util.js, espiral.js, estrela.js, planetas.js e cartoes-galaxia.js) */

/* ---------- Elementos e constantes ---------- */
const camadaSistemas = document.querySelector("#camada-sistemas");	// <g> do SVG onde as miniaturas são desenhadas
const avisoSistemas = document.querySelector("#aviso-sistemas");	// <p> de aviso (galáxia sem sistemas ou sem ponto para algum)
const CORES_ESTRELAS = ["#9fc8ff", "#fff1c1", "#ffb766", "#ff93b8", "#c3a6ff"];			// Estrelas: azul, amarela, laranja, rosa e violeta
const CORES_PLANETAS = ["#d9c7a3", "#7fb0d9", "#c97d6a", "#9cc9a1", "#e3d27a", "#b3a1d6"];	// Planetas: areia, azul, ferrugem, verde, ocre e lilás
const RAIOS_ORBITAS = [20, 31, 42];		// Raio horizontal de cada órbita (da mais próxima da estrela à mais distante)
const ACHATAMENTO = 0.42;				// Quanto a órbita é achatada na vertical (1 seria um círculo)
const MAX_PLANETAS = 12;											// Quantas vagas são desenhadas por sistema: só os planetas das vagas 1 a 12 aparecem (a contagem real continua certa)
const ESCALA_MINIATURA_EM_PE = 1.7;									// O mesmo com a tela em pé (o mapa inteiro fica menor na tela, então a miniatura cresce um pouco)
const ESCALA_MINIATURA = 1.3;										// Quanto a miniatura é ampliada na tela da galáxia: o desenho todo (estrela, órbitas e planetas) cresce por igual e o zoom até a tela do Sistema desconta isso (veja o navegacao.js), então a tela do Sistema não muda
const RAIO_ESTRELA = 5.5;											// Raio da esfera da estrela na miniatura (antes da ampliação)
const RAIO_DO_BRILHO = 28;											// Raio do halo colorido em volta da estrela
const RAIO_DA_SOMBRA = 44;											// Raio da sombra escura por baixo do sistema
const RAIO_MAXIMO_DA_AREA = 36;										// Raio máximo da área invisível que recebe o mouse (limitado para a área de um sistema não cobrir a do vizinho)
const LADO_DA_TEXTURA = 64;											// Lado, em pixels, da imagem da textura da estrela (a miniatura é pequena, então a imagem também)

/* ---------- Vagas dos planetas ---------- */
// Cada planeta ocupa uma vaga do sistema (1, 2, 3...), definida quando ele é criado (dados.js) e que só muda se ele for apagado. A vaga decide tudo o que se vê: o 1º planeta de um sistema é sempre igual, o 2º também, e assim por diante
// Apagar um planeta não muda a vaga dos outros (a órbita dele fica vazia) e um planeta novo ocupa a menor vaga livre
// Aparência de cada vaga: "cor" é a posição na lista CORES_PLANETAS (e a cor decide o tipo do planeta: 0 anéis, 1 oceano, 2 rochoso, 3 verde, 4 gasoso e 5 gelado) e "tamanho" é o raio na miniatura (entre 2.4 e 4.2)
const APARENCIAS_DAS_VAGAS = [
	{ cor: 1, tamanho: 3.2 },										// Vaga 1: azul, oceano
	{ cor: 2, tamanho: 2.6 },										// Vaga 2: ferrugem, rochoso
	{ cor: 4, tamanho: 4.2 },										// Vaga 3: ocre, gasoso (o maior de todos)
	{ cor: 0, tamanho: 3.8 },										// Vaga 4: areia, com anéis
	{ cor: 3, tamanho: 3.0 },										// Vaga 5: verde
	{ cor: 5, tamanho: 2.8 },										// Vaga 6: lilás, gelado
	{ cor: 1, tamanho: 3.6 },										// Vaga 7: oceano (outro, com outros detalhes)
	{ cor: 2, tamanho: 2.4 },										// Vaga 8: rochoso (o menor de todos)
	{ cor: 4, tamanho: 3.9 },										// Vaga 9: gasoso
	{ cor: 0, tamanho: 3.4 },										// Vaga 10: com anéis
	{ cor: 3, tamanho: 2.7 },										// Vaga 11: verde
	{ cor: 5, tamanho: 3.1 }										// Vaga 12: gelado
];

// Função que devolve a aparência (cor e tamanho) do planeta da vaga recebida: a mesma vaga dá sempre o mesmo resultado
// (a miniatura usa isto e a tela do Sistema usa o mesmo, então o planeta mantém a aparência quando o zoom chega nele; na tela do Sistema, a cor também decide o tipo do planeta)
function aparenciaDaVaga(vaga) {
	const linha = APARENCIAS_DAS_VAGAS[(vaga - 1) % APARENCIAS_DAS_VAGAS.length];	// Linha da tabela (se um dia houver mais vagas que linhas, a tabela recomeça)
	return { cor: CORES_PLANETAS[linha.cor], tamanho: linha.tamanho };	// Cor em texto "#rrggbb" e o raio
}

// Função que devolve onde fica o planeta da vaga recebida: a órbita (0 = a mais próxima da estrela) e o ângulo, em graus, contado a partir do ponto de partida do sistema
// As três primeiras vagas ocupam uma órbita cada; as seguintes recomeçam da mais próxima, 90° adiante: planetas da mesma órbita ficam sempre a 90° ou mais um do outro
function posicaoDaVaga(vaga) {
	const indice = (vaga - 1) % MAX_PLANETAS;						// Número da vaga contando do zero (0 a 11)
	const orbita = indice % RAIOS_ORBITAS.length;					// Órbita da vaga: 0, 1, 2, 0, 1, 2...
	const volta = Math.floor(indice / RAIOS_ORBITAS.length);		// Quantos planetas vêm antes deste na mesma órbita (0 a 3)
	const graus = (orbita * 120 + volta * 90) % 360;				// Cada órbita parte 120° depois da anterior e cada planeta seguinte da órbita avança 90°
	return { orbita: orbita, graus: graus };						// Órbita e ângulo da vaga
}

// Função que devolve o ângulo, em radianos, do planeta da vaga recebida; "partida" é o ponto de partida do sistema (sorteado pelo id dele, então cada sistema fica um pouco diferente)
function anguloDaVaga(partida, vaga) {
	return partida + posicaoDaVaga(vaga).graus * Math.PI / 180;		// Ponto de partida mais o ângulo da vaga
}

// Função que escolhe, entre os planetas de um sistema, os que ganham desenho (vagas de 1 a MAX_PLANETAS), na ordem das vagas
function planetasDesenhados(planetas) {
	return planetas.filter(function (planeta) { return planeta.vaga >= 1 && planeta.vaga <= MAX_PLANETAS; }).sort(function (a, b) { return a.vaga - b.vaga; });	// Só as vagas desenháveis, da menor para a maior
}

// Função que diz quantas órbitas o sistema desenha: até a mais distante que algum planeta usa, no mínimo uma (uma órbita vazia entre planetas continua aparecendo)
function quantidadeDeOrbitas(desenhados) {
	let maior = 0;													// Órbita mais distante usada até agora (0 = a mais próxima)
	desenhados.forEach(function (planeta) { maior = Math.max(maior, posicaoDaVaga(planeta.vaga).orbita); });	// Para cada planeta, guarda a órbita mais distante
	return maior + 1;												// Quantidade de órbitas
}

/* ---------- Formato do mapa ---------- */
// Função que devolve quanto a miniatura é ampliada no formato de agora do mapa (em pé ou deitado; formatoDoMapa vem do espiral.js)
function escalaDaMiniatura() {
	return formatoDoMapa.emPe ? ESCALA_MINIATURA_EM_PE : ESCALA_MINIATURA;	// Escala do formato de agora
}

// Função que devolve a inclinação com que as órbitas aparecem na tela (a miniatura e a tela do Sistema usam a mesma, para o zoom coincidir)
// Com a tela em pé as órbitas também ficam em pé, com metade da inclinação sorteada: assim o sistema usa a altura da tela e nenhum planeta sai pelos lados
function inclinacaoNaTela(inclinacao) {
	return formatoDoMapa.emPe ? 90 + inclinacao / 2 : inclinacao;	// Em graus
}

/* ---------- Desenho de um sistema ---------- */
// Função que cria o degradê da esfera da estrela: branco no centro, a cor da estrela no meio e um tom mais escuro na borda (dá a impressão de uma bola de luz, mesmo antes de a textura ficar pronta)
function criarDegradeDaEsfera(id, cor) {
	const degrade = elementoSvg("radialGradient", { id: id });			// Degradê circular com o id recebido
	degrade.appendChild(elementoSvg("stop", { offset: "0", "stop-color": "#fff" }));	// Centro: branco, o miolo quente da estrela
	degrade.appendChild(elementoSvg("stop", { offset: "0.45", "stop-color": misturarCor(cor, [255, 255, 255], 0.55) }));	// Meio: a cor da estrela bem clara
	degrade.appendChild(elementoSvg("stop", { offset: "0.85", "stop-color": cor }));	// Perto da borda: a cor da estrela
	degrade.appendChild(elementoSvg("stop", { offset: "1", "stop-color": misturarCor(cor, [0, 0, 0], 0.3) }));	// Borda: um pouco mais escura (o escurecimento da beirada é o que faz a esfera parecer redonda)
	return degrade;														// Devolve o degradê pronto
}

// Função que cria o degradê da coroa da estrela (o mesmo da tela do Sistema): o miolo fica escondido atrás da esfera e só a luz em volta dela aparece, desmanchando
function criarDegradeDaCoroa(id, cor) {
	const degrade = elementoSvg("radialGradient", { id: id });			// Degradê circular com o id recebido
	degrade.appendChild(elementoSvg("stop", { offset: "0", "stop-color": "#fff" }));	// Centro: branco (fica escondido atrás da esfera)
	degrade.appendChild(elementoSvg("stop", { offset: "0.6", "stop-color": misturarCor(cor, [255, 255, 255], 0.55) }));	// Até perto da borda da esfera: tom claro da cor (também escondido)
	degrade.appendChild(elementoSvg("stop", { offset: "0.66", "stop-color": misturarCor(cor, [255, 255, 255], 0.35), "stop-opacity": "0.7" }));	// Logo depois da borda da esfera: coroa clara e forte
	degrade.appendChild(elementoSvg("stop", { offset: "0.8", "stop-color": cor, "stop-opacity": "0.2" }));	// Mais longe: a cor da estrela, já fraca
	degrade.appendChild(elementoSvg("stop", { offset: "1", "stop-color": cor, "stop-opacity": "0" }));	// Borda: some por completo
	return degrade;														// Devolve o degradê pronto
}

// Função que cria o degradê que dá volume aos planetas: um ponto de luz do lado esquerdo e sombra do direito (cada planeta gira o degradê para deixar o lado claro virado para a estrela)
function criarDegradeDoPlaneta(id) {
	const degrade = elementoSvg("radialGradient", { id: id, cx: "0.5", cy: "0.5", r: "0.58", fx: "0.3", fy: "0.42" });	// Degradê circular cujo foco (onde fica a luz) está deslocado para cima e para a esquerda
	degrade.appendChild(elementoSvg("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": "0.55" }));	// Foco: brilho branco
	degrade.appendChild(elementoSvg("stop", { offset: "0.35", "stop-color": "#fff", "stop-opacity": "0" }));	// O brilho some logo
	degrade.appendChild(elementoSvg("stop", { offset: "0.7", "stop-color": "#000", "stop-opacity": "0.32" }));	// Do outro lado, começa a sombra
	degrade.appendChild(elementoSvg("stop", { offset: "1", "stop-color": "#000", "stop-opacity": "0.78" }));	// Beirada longe da luz: bem escura
	return degrade;														// Devolve o degradê pronto
}

// Função que cria o degradê das faixas dos planetas gasosos: listras escuras e horizontais, bem suaves
function criarDegradeDasFaixas(id) {
	const degrade = elementoSvg("linearGradient", { id: id, x1: "0", y1: "0", x2: "0", y2: "1" });	// Degradê de cima para baixo
	const paradas = [[0.18, 0], [0.27, 0.3], [0.36, 0], [0.5, 0], [0.58, 0.34], [0.68, 0], [0.78, 0.28], [0.86, 0]];	// Pontos do degradê: [posição de 0 a 1, força da listra]
	// Cada parada vira um ponto do degradê (preto, com a força da listra)
	paradas.forEach(function (parada) {
		degrade.appendChild(elementoSvg("stop", { offset: parada[0], "stop-color": "#000", "stop-opacity": parada[1] }));	// Ponto do degradê
	});
	return degrade;														// Devolve o degradê pronto
}

// Função que cria uma metade do anel de um planeta (a de trás passa atrás da esfera; a da frente, por cima dela); o anel é uma elipse inclinada
function criarAneisDaMiniatura(cor, tamanho, deTras) {
	const a = tamanho * 2.1;											// Raio horizontal do anel
	const b = tamanho * 0.62;											// Raio vertical do anel (achatado)
	const grupo = elementoSvg("g", { transform: "rotate(-24)" });		// Anel inclinado
	grupo.appendChild(elementoSvg("path", {
		d: `M ${-a.toFixed(2)} 0 A ${a.toFixed(2)} ${b.toFixed(2)} 0 0 ${deTras ? 1 : 0} ${a.toFixed(2)} 0`,	// Meia elipse: por cima (de trás) ou por baixo (da frente)
		fill: "none",													// Só a linha
		stroke: misturarCor(cor, [255, 255, 255], 0.4),					// Linha clara, da cor do planeta
		"stroke-width": (tamanho * 0.28).toFixed(2),					// Espessura do anel
		"stroke-opacity": "0.85"										// Um pouco transparente
	}));
	return grupo;														// Devolve o anel
}

// Função que monta o planeta da miniatura: esfera com a cor da vaga, faixas (nos gasosos), anéis (nos que têm) e um sombreado que deixa o lado claro virado para a estrela; (x, y) é o ponto do planeta no grupo inclinado
function criarPlanetaDaMiniatura(planeta, x, y, cor, tamanho, idLuz, idFaixas) {
	const indiceDaCor = CORES_PLANETAS.indexOf(cor);					// Qual das cores da lista é esta (0 é o planeta com anéis e 4, o gasoso)
	const luz = Math.atan2(-y, -x) * 180 / Math.PI - 180;				// Quanto girar o degradê para o lado claro (que fica à esquerda) apontar para a estrela, que está na origem
	const grupo = elementoSvg("g", { class: "planeta", "data-planeta-id": planeta.id, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });	// Grupo do planeta, levado ao seu ponto
	if (indiceDaCor === 0) grupo.appendChild(criarAneisDaMiniatura(cor, tamanho, true));	// Metade de trás do anel, por baixo da esfera
	grupo.appendChild(elementoSvg("circle", { class: "esfera", r: tamanho, fill: cor }));	// Esfera com a cor da vaga
	if (indiceDaCor === 4) grupo.appendChild(elementoSvg("circle", { class: "faixas", r: tamanho, fill: `url(#${idFaixas})` }));	// Faixas escuras dos planetas gasosos
	const sombreado = elementoSvg("g", { transform: `rotate(${luz.toFixed(1)})` });	// Grupo girado para o lado claro apontar para a estrela
	sombreado.appendChild(elementoSvg("circle", { class: "sombreado", r: tamanho, fill: `url(#${idLuz})` }));	// Luz e sombra por cima da esfera
	grupo.appendChild(sombreado);										// Coloca o sombreado no planeta
	if (indiceDaCor === 0) grupo.appendChild(criarAneisDaMiniatura(cor, tamanho, false));	// Metade da frente do anel, por cima da esfera
	return grupo;														// Devolve o planeta pronto
}

// Função que monta a miniatura de um sistema solar: estrela luminosa, órbitas e um planeta com volume por anotação; "pinturas" recebe a função que pinta a textura da estrela (rodam depois, uma por vez)
function criarSistemaSvg(sistema, planetas, ponto, galaxiaId, pinturas) {
	const sorteio = criarSorteador(numeroDoId(sistema.id));				// Sorteador próprio deste sistema (o visual nunca muda entre recarregamentos)
	const corEstrela = CORES_ESTRELAS[Math.floor(sorteio() * CORES_ESTRELAS.length)];	// Cor da estrela, escolhida pelo sorteio
	const inclinacao = inclinacaoNaTela((sorteio() - 0.5) * 80);		// Inclinação das órbitas, entre -40 e +40 graus (com a tela em pé, em volta da vertical)
	const partida = sorteio() * 2 * Math.PI;							// Ponto de partida do sistema: gira todas as vagas juntas (é o sorteio que antes definia o ângulo do 1º planeta)
	const desenhados = planetasDesenhados(planetas);					// Só os planetas das vagas 1 a 12 aparecem na miniatura, na ordem das vagas
	const quantidadeAneis = quantidadeDeOrbitas(desenhados);			// Número de órbitas: até a mais distante que algum planeta usa (de 1 a 3)
	const idBrilho = "brilho-" + sistema.id;							// Id do degradê do brilho (um por sistema)
	const idSombra = "sombra-" + sistema.id;							// Id do degradê da sombra
	const idEsfera = "esfera-" + sistema.id;							// Id do degradê da esfera da estrela
	const idCoroa = "coroa-" + sistema.id;								// Id do degradê da coroa da estrela
	const idLuz = "luz-" + sistema.id;									// Id do degradê de luz e sombra dos planetas
	const idFaixas = "faixas-" + sistema.id;							// Id do degradê das faixas dos planetas gasosos
	const inclinar = `rotate(${inclinacao.toFixed(1)})`;				// Inclinação, no formato do SVG (as órbitas e os planetas giram juntos)

	// Grupo externo: só leva o sistema até o seu ponto no mapa
	const posicao = elementoSvg("g", { transform: `translate(${ponto.x} ${ponto.y})` });	// Move a origem (0,0) para o ponto do slot
	// Link do sistema: recebe o hover, o cursor e o clique (o navegacao.js intercepta o clique para fazer o zoom; o href real serve para o teclado e para abrir em nova aba)
	const grupo = elementoSvg("a", { class: "sistema", href: "index.html?galaxia=" + encodeURIComponent(galaxiaId) + "&sistema=" + encodeURIComponent(sistema.id), "data-sistema-id": sistema.id, "data-nome": sistema.nome, "data-quantidade": planetas.length, "data-orbitas": quantidadeAneis, "data-inclinacao": inclinacao.toFixed(1) });	// <a> do SVG: clicável e acessível pelo teclado (o cartão fixo e o cartoes-galaxia.js usam estes data-)
	posicao.appendChild(grupo);											// Coloca o grupo do sistema dentro do grupo de posição

	// Nome acessível do link (lido por leitores de tela; o nome que se vê fica no cartão fixo, que os leitores de tela ignoram)
	grupo.setAttribute("aria-label", `${sistema.nome} — ${textoDaQuantidade(planetas.length, "nenhuma anotação", "1 anotação", "anotações")}`);	// Nome do sistema e quantidade de anotações (setAttribute: texto seguro)

	// Os degradês ficam em <defs>, que guarda coisas usadas mas não desenhadas direto
	const definicoes = elementoSvg("defs");								// Cria o <defs>
	definicoes.appendChild(criarDegrade(idBrilho, corEstrela, "0.9", "0.3"));	// Brilho: cor da estrela, forte no centro
	definicoes.appendChild(criarDegrade(idSombra, "#000", "0.45", "0.28"));	// Sombra: preto, para a miniatura aparecer mesmo sobre áreas claras
	definicoes.appendChild(criarDegradeDaEsfera(idEsfera, corEstrela));	// Esfera da estrela
	definicoes.appendChild(criarDegradeDaCoroa(idCoroa, corEstrela));	// Coroa da estrela
	definicoes.appendChild(criarDegradeDoPlaneta(idLuz));				// Luz e sombra dos planetas
	definicoes.appendChild(criarDegradeDasFaixas(idFaixas));			// Faixas dos planetas gasosos
	grupo.appendChild(definicoes);										// Coloca as definições dentro do grupo

	// Tudo o que se vê da miniatura fica num grupo ampliado (o zoom até a tela do Sistema desconta essa ampliação, ver navegacao.js)
	const corpo = elementoSvg("g", { transform: `scale(${escalaDaMiniatura()})` });	// Amplia o desenho a partir do centro do sistema
	grupo.appendChild(corpo);											// Coloca o corpo no sistema

	// Área invisível maior que a miniatura, para o mouse acertar o sistema com facilidade (limitada, para não cobrir o vizinho)
	corpo.appendChild(elementoSvg("circle", { class: "area", r: Math.min(RAIOS_ORBITAS[RAIOS_ORBITAS.length - 1] + 6, RAIO_MAXIMO_DA_AREA) }));	// Círculo transparente em volta da estrela
	// Sombra: círculo escuro e suave por baixo de tudo, que dá contraste sobre o fundo claro
	corpo.appendChild(elementoSvg("circle", { class: "sombra", r: RAIO_DA_SOMBRA, fill: `url(#${idSombra})` }));	// Mancha escura que some nas bordas
	// Brilho: círculo grande preenchido com o degradê da cor da estrela
	corpo.appendChild(elementoSvg("circle", { class: "brilho", r: RAIO_DO_BRILHO, fill: `url(#${idBrilho})` }));	// Halo luminoso em volta da estrela

	// Órbitas (e os planetas que passam atrás da estrela) ficam num grupo inclinado
	const orbitas = elementoSvg("g", { transform: inclinar });			// Gira o grupo pela inclinação sorteada
	corpo.appendChild(orbitas);											// Coloca o grupo das órbitas no sistema
	// Desenha cada órbita (elipse achatada) em volta da estrela
	for (let i = 0; i < quantidadeAneis; i++) {
		const rx = RAIOS_ORBITAS[i];									// Raio horizontal desta órbita
		orbitas.appendChild(elementoSvg("ellipse", { class: "orbita", rx: rx, ry: (rx * ACHATAMENTO).toFixed(1) }));	// Elipse centrada na estrela
	}

	// Estrela: coroa de luz, esfera com degradê e, por cima, a textura (que é pintada depois e aparece devagar)
	const estrela = elementoSvg("g", { class: "estrela" });				// Grupo da estrela
	estrela.appendChild(elementoSvg("circle", { class: "coroa", r: (RAIO_ESTRELA / 0.645).toFixed(2), fill: `url(#${idCoroa})` }));	// Coroa: luz que desmancha em volta da esfera (a esfera ocupa 0,645 dela)
	estrela.appendChild(elementoSvg("circle", { class: "esfera-estrela", r: RAIO_ESTRELA, fill: `url(#${idEsfera})` }));	// Esfera com o degradê (já aparece antes da textura)
	const sol = criarEstrelaSvg(sistema.id, corEstrela, RAIO_ESTRELA, LADO_DA_TEXTURA);	// Textura da estrela (a mesma da tela do Sistema, em tamanho menor; função do estrela.js)
	estrela.appendChild(sol.imagem);									// Coloca a textura na estrela
	pinturas.push(sol.pintar);											// A textura será pintada depois, junto com as dos outros sistemas
	corpo.appendChild(estrela);											// A estrela fica por cima das órbitas e dos planetas de trás

	// Os planetas da metade da frente da órbita passam por cima da estrela: ficam num segundo grupo inclinado, desenhado depois dela
	const frente = elementoSvg("g", { transform: inclinar });			// Grupo inclinado dos planetas da frente
	corpo.appendChild(frente);											// Coloca o grupo depois da estrela

	// Desenha um planeta para cada anotação, cada um na órbita e no ponto da sua vaga
	desenhados.forEach((planeta) => {
		const lugar = posicaoDaVaga(planeta.vaga);						// Órbita da vaga do planeta (não depende dos outros planetas)
		const rx = RAIOS_ORBITAS[lugar.orbita];							// Raio horizontal da órbita
		const angulo = anguloDaVaga(partida, planeta.vaga);				// Posição do planeta na órbita (ângulo da vaga)
		const { cor, tamanho } = aparenciaDaVaga(planeta.vaga);			// Cor e tamanho vêm da vaga do planeta (e não da posição dele na lista nem do id)
		const desenho = criarPlanetaDaMiniatura(planeta, rx * Math.cos(angulo), rx * ACHATAMENTO * Math.sin(angulo), cor, tamanho, idLuz, idFaixas);	// Planeta pronto, no ponto da órbita
		// Metade da frente da órbita (seno positivo, a de baixo da elipse): por cima da estrela; a de trás: por baixo dela
		if (Math.sin(angulo) > 0) frente.appendChild(desenho);			// Planeta da frente
		else orbitas.appendChild(desenho);								// Planeta de trás
	});

	return posicao;														// Devolve o sistema pronto para ser colocado no mapa
}

/* ---------- Desenho de todos os sistemas ---------- */
// Função que desenha, na camada do mapa, os sistemas da galáxia recebida (e cria os cartões fixos deles, que ficam no cartoes-galaxia.js)
function renderizarSistemas(galaxia) {
	camadaSistemas.replaceChildren();									// Limpa a camada antes de desenhar
	avisoSistemas.hidden = true;										// Esconde o aviso (só reaparece se faltar ponto)

	// Sem galáxia, não há o que desenhar (os cartões também são limpos)
	if (!galaxia) {
		montarCartoesDaGalaxia();										// Limpa os cartões (função do cartoes-galaxia.js)
		return;															// Nada mais a fazer
	}

	const sistemas = listarSistemas(galaxia.id);						// Sistemas desta galáxia (função do dados.js)
	const p = parametrosDaGalaxia(galaxia.id);							// "Jeito" da galáxia (o mesmo do fundo e da miniatura do Universo)
	const pontos = posicoesDosSistemas(p, geometriaDaGalaxia(p));		// Pontos sobre os braços onde os sistemas ficam (função do espiral.js)
	const pinturas = [];												// Funções que pintam a textura da estrela de cada sistema (rodam depois, uma por vez)

	// O 1º sistema vai no 1º ponto dos braços, o 2º no 2º ponto, e assim por diante
	sistemas.forEach((sistema, i) => {
		const ponto = pontos[i];										// Ponto reservado para este sistema
		if (!ponto) return;												// Sem ponto sobrando, o sistema não é desenhado
		const planetas = listarPlanetas(sistema.id);					// Anotações deste sistema (função do dados.js)
		camadaSistemas.appendChild(criarSistemaSvg(sistema, planetas, ponto, galaxia.id, pinturas));	// Desenha a miniatura e coloca no mapa
	});

	pintarPlanetasEmFila(pinturas);										// Pinta as texturas das estrelas, uma por vez, sem travar a tela (função do planetas.js)
	montarCartoesDaGalaxia();											// Cria um cartão fixo e uma reta para cada sistema desenhado (função do cartoes-galaxia.js)

	// Galáxia sem sistemas: aviso com o botão que cria o primeiro
	if (sistemas.length === 0) {
		preencherAviso(avisoSistemas, "Esta galáxia ainda não tem sistemas.", [	// Frase e botão (função do lista.js)
			{ texto: "Criar o primeiro sistema", acao: "novo-sistema", principal: true }	// Abre a janelinha do nome (edicao.js)
		]);
	}

	const semPonto = sistemas.length - pontos.length;					// Quantos sistemas ficaram sem ponto
	// Se faltou ponto, mostra o aviso
	if (semPonto > 0) {
		avisoSistemas.textContent = textoSoNaLista(semPonto, "sistema", "sistemas");	// Texto do aviso (função do cartoes.js)
		avisoSistemas.hidden = false;									// Deixa o aviso visível
	}
}