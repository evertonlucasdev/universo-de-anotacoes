/* Tela do Sistema Solar: a miniatura do sistema ampliada, com a estrela no centro e os planetas (um por anotação) girando devagar nas órbitas, cada um com um cartão de vidro de nome que o acompanha dentro do próprio desenho (usa util.js, sistemas.js, planetas.js, estrela.js, fundo.js e cartoes.js) */

/* ---------- Elementos e constantes ---------- */
const cenaSistema = document.querySelector("#cena-sistema");		// Tela do Sistema (SVG com a estrela, as órbitas e os planetas)
const camadaPlanetas = document.querySelector("#camada-planetas");	// <g> do SVG onde tudo é desenhado
const tituloSistema = document.querySelector("#titulo-sistema");	// <h1> onde aparece o nome do sistema
const avisoPlanetas = document.querySelector("#aviso-planetas");	// <p> de aviso (sistema sem planetas ou com planetas demais)
const mapaSistema = document.querySelector("#mapa-sistema");		// <svg> da tela do Sistema (recebe a escala que mantém os cartões com o mesmo tamanho na tela)
const LARGURA_CAIXA_CARTAO = 1000;									// Largura (em unidades do mapa) da caixa que guarda o cartão de um planeta: folgada, o cartão fica no meio dela
const ALTURA_CAIXA_CARTAO = 200;									// Altura (em unidades do mapa) da mesma caixa
const FOLGA_CARTAO_PLANETA = 4;										// Espaço (em unidades do mapa) entre o planeta e o cartão embaixo dele
const CENTRO_SISTEMA = { x: 800, y: 500 };							// Onde fica a estrela, no mapa de 1600 x 1000
const ESCALA_SISTEMA = 13;											// Quantas vezes a miniatura do sistema cresce até esta tela (o zoom usa esse número)
const ESCALA_PLANETA = 9;											// Quanto o planeta da miniatura (raio 2,4 a 4,2) cresce nesta tela (um pouco menos que o resto, para não ficar enorme)
const PERIODO_ORBITA_INICIAL = 60;									// Segundos que o planeta da órbita mais próxima leva para dar uma volta (os de fora são mais lentos)
const FORCA_PULSO = 0.05;											// Quanto o brilho da estrela cresce e encolhe no pulsar (0,05 = 5% para cada lado)

/* ---------- Estado ---------- */
let sistemaMostrado = null;											// Sistema que a tela do Sistema mostra (ou mostrou por último); null se ainda nenhum
let orbitasDesenhadas = [];											// Dados de cada planeta desenhado (órbita, ângulo, velocidade e o elemento)
let tempoOrbital = 0;												// Segundos de "tempo dos planetas" (só avança enquanto as órbitas giram)
let ultimoQuadro = 0;												// Hora do quadro anterior da animação (0 = a animação acabou de começar)
let quadroOrbitas = null;											// Número do pedido de animação em andamento (null = órbitas paradas)
let camadaAtras = null;												// <g> dos planetas que estão atrás da estrela (desenhado antes dela)
let camadaFrente = null;											// <g> dos planetas que estão na frente da estrela (desenhado depois dela)
let estrelaPulsante = null;											// Círculos da estrela que pulsam, com o raio de repouso de cada um (null enquanto nada foi desenhado)

/* ---------- Parâmetros do sistema ---------- */
// Função que sorteia o "jeito" do sistema a partir do id dele; a ordem dos sorteios é a mesma da miniatura (sistemas.js), então a cor da estrela, a inclinação e as posições iniciais batem com ela
// A cor e o tamanho de cada planeta não saem desses sorteios: vêm do id da própria anotação (aparenciaDoPlaneta, do sistemas.js, a mesma função da miniatura), então não mudam quando outras anotações são apagadas
function parametrosDoSistema(sistema, desenhados) {
	const quantidade = desenhados.length;								// Quantos planetas serão desenhados (a lista tem só as anotações que ganham planeta)
	const sorteio = criarSorteador(numeroDoId(sistema.id));				// Mesmo sorteador da miniatura
	const corEstrela = CORES_ESTRELAS[Math.floor(sorteio() * CORES_ESTRELAS.length)];	// Cor da estrela (mesma da miniatura)
	const inclinacao = (sorteio() - 0.5) * 80;							// Inclinação das órbitas, entre -40 e +40 graus (a mesma da miniatura)
	const quantidadeAneis = Math.min(RAIOS_ORBITAS.length, Math.max(1, quantidade));	// Número de órbitas: de 1 até 3, como na miniatura
	const raios = [];													// Raio horizontal de cada órbita, já ampliado
	for (let i = 0; i < quantidadeAneis; i++) {	// Para cada órbita
		raios.push(RAIOS_ORBITAS[i] * ESCALA_SISTEMA);					// Mesmo raio da miniatura, vezes a escala
	}
	const planetas = [];												// Órbita, cor, tamanho e ângulo inicial de cada planeta
	for (let i = 0; i < quantidade; i++) {	// Para cada planeta, na mesma ordem de sorteios da miniatura
		const angulo = sorteio() * 2 * Math.PI;							// Posição inicial do planeta na órbita
		sorteio();														// Descarta o número que antes sorteava a cor (igual à miniatura: os ângulos de todos os planetas continuam os mesmos de antes)
		sorteio();														// Descarta o número que antes sorteava o tamanho
		const aparencia = aparenciaDoPlaneta(desenhados[i].id);			// Cor e tamanho vêm do id do planeta (função do sistemas.js, a mesma da miniatura)
		planetas.push({ orbita: i % quantidadeAneis, angulo: angulo, cor: aparencia.cor, tamanho: aparencia.tamanho });	// Guarda o planeta (as órbitas se revezam, como na miniatura)
	}
	// Planetas da mesma órbita giram na mesma velocidade e nunca se afastam; por isso são espalhados por igual, a partir do primeiro (o primeiro de cada órbita continua onde estava na miniatura)
	for (let o = 0; o < quantidadeAneis; o++) {	// Para cada órbita
		const daOrbita = planetas.filter(function (planeta) { return planeta.orbita === o; });	// Planetas que estão nesta órbita
		daOrbita.forEach(function (planeta, j) {	// Para cada planeta da órbita
			planeta.angulo = daOrbita[0].angulo + 2 * Math.PI * j / daOrbita.length;	// Ângulo do primeiro mais a parte que cabe a ele da volta inteira
		});
	}
	return { corEstrela: corEstrela, inclinacao: inclinacao, raios: raios, planetas: planetas };	// Devolve tudo junto
}

/* ---------- Movimento das órbitas ---------- */
// Função que põe o planeta numa posição da camada (antes de "antes"; sem "antes", no fim) sem perder o foco do teclado: mover um elemento no DOM tira o foco dele, então, se ele era o planeta focado, o foco é devolvido
function moverPlaneta(camada, grupo, antes) {
	const comFoco = document.activeElement === grupo;					// Verdadeiro se este planeta tem o foco do teclado agora
	camada.insertBefore(grupo, antes);									// Move o planeta (com "antes" vazio, ele vai para o fim da camada)
	if (comFoco) grupo.focus({ preventScroll: true });					// Devolve o foco ao planeta, sem o navegador rolar a página
}

// Função que coloca cada planeta no ponto da sua órbita, de acordo com o tempo orbital, e o põe atrás ou na frente da estrela
function posicionarPlanetas() {
	orbitasDesenhadas.forEach(function (o) {	// Para cada planeta
		const angulo = o.angulo0 + o.velocidade * tempoOrbital;			// Ângulo atual: o inicial mais o que já andou
		const ex = o.rx * Math.cos(angulo);								// Posição na elipse sem inclinação (horizontal)
		const ey = o.ry * Math.sin(angulo);								// Posição na elipse sem inclinação (vertical)
		const x = CENTRO_SISTEMA.x + ex * o.cosseno - ey * o.seno;		// Gira pela inclinação e leva para o centro (horizontal)
		const y = CENTRO_SISTEMA.y + ex * o.seno + ey * o.cosseno;		// Gira pela inclinação e leva para o centro (vertical)
		o.grupo.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);	// Move o planeta (o cartão de nome está dentro do grupo e vai junto)
		o.profundidade = ey;											// Distância até quem olha: quanto maior, mais perto (é a posição na vertical da órbita, antes de inclinar)
		// Profundidade: a metade da órbita mais perto de quem olha (seno positivo, a "de baixo" da elipse) passa na frente da estrela; a outra metade passa atrás
		const naFrente = Math.sin(angulo) > 0;							// Verdadeiro se o planeta está na metade da frente da órbita
		// Só muda o planeta de camada quando ele cruza para a outra metade (mexer no DOM a cada quadro seria desperdício)
		if (o.naFrente !== naFrente) {
			o.naFrente = naFrente;										// Anota em que metade o planeta está
			moverPlaneta(naFrente ? camadaFrente : camadaAtras, o.grupo, null);	// Passa o planeta para a camada da frente ou de trás
		}
	});
	ordenarPorProfundidade(camadaAtras);								// Dentro de cada camada, o que está mais longe é desenhado primeiro...
	ordenarPorProfundidade(camadaFrente);								// ...e o que está mais perto fica por cima (inclusive os cartões de nome)
	pulsarEstrela();													// Atualiza o pulsar da estrela
}

// Função que ordena os planetas de uma camada do mais longe para o mais perto (o que vem depois no desenho fica por cima, então um planeta que passa na frente de outro, ou do cartão dele, o esconde)
// Só mexe no desenho dos planetas que estão fora de ordem (na maioria dos quadros, nenhum)
function ordenarPorProfundidade(camada) {
	const ordenados = orbitasDesenhadas.filter(function (o) { return o.grupo.parentNode === camada; }).sort(function (a, b) { return a.profundidade - b.profundidade; });	// Planetas desta camada, do mais longe ao mais perto
	ordenados.forEach(function (o, i) {	// Para cada planeta, na ordem certa
		if (camada.children[i] !== o.grupo) moverPlaneta(camada, o.grupo, camada.children[i] || null);	// Se não está na posição certa, vai para ela
	});
}

// Função que diz ao CSS quanto o mapa foi reduzido ou ampliado na janela, para os cartões de nome (que ficam dentro do mapa) aparecerem sempre do mesmo tamanho na tela
function atualizarEscalaDosCartoes() {
	mapaSistema.style.setProperty("--escala-inversa", (1 / medirPalco().pixelPorUnidade).toFixed(4));	// Inverso de "pixels por unidade do mapa" (função do cartoes.js)
}

// Função que faz a estrela pulsar de leve: o halo, o brilho e o corpo crescem e encolhem juntos, acompanhando o tempo orbital (então param quando as animações são desligadas)
function pulsarEstrela() {
	if (!estrelaPulsante) return;										// Sem estrela desenhada, não há o que fazer
	const fase = Math.sin(2 * Math.PI * tempoOrbital / estrelaPulsante.periodo);	// Vai de -1 a 1 e volta, uma vez a cada "periodo" segundos (começa em 0, no tamanho de repouso)
	estrelaPulsante.halo.setAttribute("r", (estrelaPulsante.rHalo * (1 + FORCA_PULSO * 1.4 * fase)).toFixed(1));		// Halo: o que mais varia, por ser o mais difuso
	estrelaPulsante.brilho.setAttribute("r", (estrelaPulsante.rBrilho * (1 + FORCA_PULSO * fase)).toFixed(1));			// Brilho: varia o tamanho...
	estrelaPulsante.brilho.setAttribute("opacity", (0.94 + 0.06 * fase).toFixed(3));									// ...e um pouco a intensidade
	estrelaPulsante.corpo.setAttribute("r", (estrelaPulsante.rCorpo * (1 + FORCA_PULSO * 0.5 * fase)).toFixed(1));	// Corpo: quase não muda
	estrelaPulsante.textura.setAttribute("transform", `scale(${(1 + FORCA_PULSO * 0.5 * fase).toFixed(4)})`);	// Esfera texturizada: cresce e encolhe junto com o corpo
}

// Função chamada a cada quadro da animação: avança o tempo e reposiciona os planetas
function avancarOrbitas(agora) {
	const passo = ultimoQuadro ? Math.min(0.1, (agora - ultimoQuadro) / 1000) : 0;	// Segundos desde o quadro anterior (no máximo 0,1, para não dar saltos)
	ultimoQuadro = agora;												// Guarda a hora deste quadro
	tempoOrbital += passo;												// Avança o tempo dos planetas
	posicionarPlanetas();												// Reposiciona os planetas
	quadroOrbitas = requestAnimationFrame(avancarOrbitas);				// Pede o próximo quadro
}

// Função que liga ou desliga o giro das órbitas: gira só se as animações estão ligadas, a tela do Sistema está visível, a aba está à vista e há planetas
function controlarOrbitas() {
	const girar = animacoesLigadas && !cenaSistema.hidden && !document.hidden && orbitasDesenhadas.length > 0;	// Verdadeiro se as órbitas devem girar
	// Se deve girar e ainda não gira, começa
	if (girar && quadroOrbitas === null) {
		ultimoQuadro = 0;											// O primeiro quadro não avança o tempo
		quadroOrbitas = requestAnimationFrame(avancarOrbitas);		// Pede o primeiro quadro
	}
	// Se não deve girar e ainda gira, para (os planetas ficam onde estão)
	if (!girar && quadroOrbitas !== null) {
		cancelAnimationFrame(quadroOrbitas);						// Cancela o próximo quadro
		quadroOrbitas = null;										// Anota que parou
	}
}
document.addEventListener("visibilitychange", controlarOrbitas);	// Ao trocar de aba, para ou retoma o giro (não gasta processador à toa)

/* ---------- Desenho ---------- */
// Função que desenha a estrela, as órbitas e os planetas do sistema recebido
function renderizarPlanetas(sistema) {
	camadaPlanetas.replaceChildren();									// Limpa a camada antes de desenhar
	avisoPlanetas.hidden = true;										// Esconde o aviso (só reaparece se for preciso)
	atualizarEscalaDosCartoes();										// Acerta o tamanho dos cartões de nome para a janela de agora
	orbitasDesenhadas = [];												// Esquece os planetas anteriores
	estrelaPulsante = null;												// Esquece a estrela anterior
	tempoOrbital = 0;													// Recomeça o tempo: os planetas entram onde estavam na miniatura
	const pinturas = [];												// Funções que pintam as texturas da estrela e dos planetas (rodam depois, uma por vez)

	const planetas = listarPlanetas(sistema.id);						// Anotações deste sistema (função do dados.js)
	const desenhados = planetas.slice(0, MAX_PLANETAS);					// Só os primeiros planetas ganham órbita (MAX_PLANETAS vem do sistemas.js)
	const g = parametrosDoSistema(sistema, desenhados);					// Aparência dos planetas, inclinação e raios das órbitas
	const radianos = g.inclinacao * Math.PI / 180;						// Inclinação em radianos
	const cosseno = Math.cos(radianos);									// Cosseno da inclinação
	const seno = Math.sin(radianos);									// Seno da inclinação
	const idHalo = "sg-halo-" + sistema.id;								// Id do degradê do halo da estrela (um por sistema)
	const idBrilho = "sg-brilho-" + sistema.id;							// Id do degradê do brilho da estrela
	const idCorpo = "sg-corpo-" + sistema.id;							// Id do degradê do corpo da estrela

	// Degradês: o halo e o brilho da estrela e um para cada planeta
	const definicoes = elementoSvg("defs");								// <defs> guarda coisas usadas, mas não desenhadas direto
	definicoes.appendChild(criarDegrade(idHalo, g.corEstrela, "0.3", "0.08"));		// Halo grande e bem fraco
	definicoes.appendChild(criarDegrade(idBrilho, g.corEstrela, "0.9", "0.3"));	// Brilho médio e forte (o mesmo da miniatura)
	// Degradê do corpo da estrela: o miolo fica escondido atrás da esfera texturizada e só a coroa em volta dela aparece, desmanchando em luz (em vez de um disco chapado)
	const corpoEstrela = elementoSvg("radialGradient", { id: idCorpo });	// Degradê circular do corpo
	corpoEstrela.appendChild(elementoSvg("stop", { offset: "0", "stop-color": "#fff" }));	// Centro: branco (fica escondido atrás da esfera texturizada)
	corpoEstrela.appendChild(elementoSvg("stop", { offset: "0.6", "stop-color": misturarCor(g.corEstrela, [255, 255, 255], 0.55) }));	// Até perto da borda da esfera: tom claro da cor (também escondido)
	corpoEstrela.appendChild(elementoSvg("stop", { offset: "0.66", "stop-color": misturarCor(g.corEstrela, [255, 255, 255], 0.35), "stop-opacity": "0.7" }));	// Logo depois da borda da esfera: coroa clara e forte
	corpoEstrela.appendChild(elementoSvg("stop", { offset: "0.8", "stop-color": g.corEstrela, "stop-opacity": "0.2" }));	// Mais longe: a cor da estrela, já fraca
	corpoEstrela.appendChild(elementoSvg("stop", { offset: "1", "stop-color": g.corEstrela, "stop-opacity": "0" }));	// Borda: some por completo
	definicoes.appendChild(corpoEstrela);							// Guarda o degradê nas definições
	camadaPlanetas.appendChild(definicoes);								// Coloca as definições na camada

	// Órbitas: elipses inclinadas, todas num grupo só (os planetas ficam fora dele, para os nomes não girarem); são desenhadas primeiro, por baixo de tudo
	const grupoOrbitas = elementoSvg("g", { transform: `translate(${CENTRO_SISTEMA.x} ${CENTRO_SISTEMA.y}) rotate(${g.inclinacao.toFixed(1)})` });	// Leva ao centro e inclina
	g.raios.forEach(function (rx) {	// Para cada órbita
		grupoOrbitas.appendChild(elementoSvg("ellipse", { class: "orbita-grande", rx: rx.toFixed(1), ry: (rx * ACHATAMENTO).toFixed(1) }));	// Elipse centrada na estrela (ACHATAMENTO vem do sistemas.js, o mesmo da miniatura)
	});
	camadaPlanetas.appendChild(grupoOrbitas);							// Coloca as órbitas na camada

	// Ordem de desenho (o que vem depois fica por cima): órbitas, planetas de trás, estrela e planetas da frente
	camadaAtras = elementoSvg("g");										// Camada dos planetas que passam atrás da estrela
	camadaPlanetas.appendChild(camadaAtras);							// Vem logo depois das órbitas, antes da estrela

	// Estrela no centro: halo, brilho e corpo
	const estrela = elementoSvg("g", { class: "estrela-central", transform: `translate(${CENTRO_SISTEMA.x} ${CENTRO_SISTEMA.y})` });	// Grupo da estrela, levado ao centro
	const dicaEstrela = elementoSvg("title");							// Dica ao deixar o mouse parado sobre a estrela
	dicaEstrela.textContent = sistema.nome;								// Nome do sistema (textContent: texto seguro)
	estrela.appendChild(dicaEstrela);									// Coloca a dica na estrela
	const rHalo = 26 * ESCALA_SISTEMA * 1.5;							// Raio de repouso do halo (1,5 vez o brilho)
	const rBrilho = 26 * ESCALA_SISTEMA;								// Raio de repouso do brilho (o da miniatura, ampliado)
	const rCorpo = 5.5 * ESCALA_SISTEMA * 1.3;							// Raio de repouso do corpo (o da miniatura, ampliado, com a borda suave)
	const halo = elementoSvg("circle", { r: rHalo, fill: `url(#${idHalo})` });			// Halo grande
	const brilho = elementoSvg("circle", { r: rBrilho, fill: `url(#${idBrilho})` });	// Brilho em volta do corpo
	const corpo = elementoSvg("circle", { r: rCorpo, fill: `url(#${idCorpo})` });		// Corpo da estrela
	const rSol = 60;													// Raio da esfera texturizada da estrela, em unidades do mapa (maior que os planetas, como na referência)
	const sol = criarEstrelaSvg(sistema.id, g.corEstrela, rSol);		// Esfera da estrela com granulação (função do estrela.js)
	pinturas.push(sol.pintar);											// A estrela é a primeira a ser pintada (é o que mais aparece)
	estrela.append(halo, brilho, corpo, sol.imagem);					// Coloca halo, brilho, corpo e a esfera texturizada na estrela, do fundo para a frente
	camadaPlanetas.appendChild(estrela);								// Coloca a estrela na camada
	estrelaPulsante = { halo: halo, brilho: brilho, corpo: corpo, rHalo: rHalo, rBrilho: rBrilho, rCorpo: rCorpo, textura: sol.imagem, periodo: pulsoDoSistema(sistema.id).periodo };	// Guarda os círculos, os raios de repouso e o período do pulsar (o mesmo da miniatura, função do sistemas.js)

	camadaFrente = elementoSvg("g");									// Camada dos planetas que passam na frente da estrela
	camadaPlanetas.appendChild(camadaFrente);							// Vem depois da estrela, por cima dela

	// Planetas: um por anotação, cada um na sua órbita
	desenhados.forEach(function (planeta, i) {	// Para cada planeta
		const p = g.planetas[i];										// Cor, tamanho e ângulo inicial sorteados
		const raio = p.tamanho * ESCALA_PLANETA;						// Raio do planeta na tela
		const raioOrbita = g.raios[p.orbita];							// Raio horizontal da órbita deste planeta
		const desenho = criarPlanetaSvg(planeta.id, p.cor, raio);		// Planeta em SVG: esfera de base, textura, anéis e contorno de foco (função do planetas.js)
		desenho.defs.forEach(function (definicao) { definicoes.appendChild(definicao); });	// Guarda os degradês e recortes do planeta nas definições
		pinturas.push(desenho.pintar);									// A textura é pintada depois, um planeta por vez (assim a tela não trava)

		const grupo = elementoSvg("a", { class: "planeta", href: "anotacao.html?planeta=" + encodeURIComponent(planeta.id), "data-planeta-id": planeta.id });	// Link do planeta: clicar nele (ou no cartão, ou Enter com o foco nele) abre a página da anotação (a posição vem do posicionarPlanetas)
		const dica = elementoSvg("title");								// Dica com o nome inteiro
		dica.textContent = planeta.nome;								// Nome da anotação (textContent: texto seguro)
		grupo.appendChild(dica);										// Coloca a dica no planeta
		grupo.appendChild(elementoSvg("circle", { class: "area", r: (raio * desenho.extensao + 10).toFixed(1) }));	// Área invisível maior, para o mouse acertar com facilidade
		desenho.camadas.forEach(function (camada) { grupo.appendChild(camada); });	// Camadas do planeta, do fundo para a frente: anéis de trás, corpo, textura, anéis da frente e contorno de foco
		// Cartão de vidro com o nome, DENTRO do grupo do planeta: assim ele anda com o planeta e é desenhado na mesma profundidade (a estrela e os planetas que passam na frente o escondem)
		const cartao = criarCartao(planeta.nome, "");					// Cartão só com o nome (função do cartoes.js; o CSS corta nomes muito longos com "…")
		const linhaCartao = document.createElement("div");				// Linha que centraliza o cartão na caixa
		linhaCartao.className = "cartao-linha";							// Classe para o CSS estilizar
		linhaCartao.appendChild(cartao);								// Coloca o cartão na linha
		const caixaCartao = elementoSvg("foreignObject", { class: "cartao-planeta", x: -LARGURA_CAIXA_CARTAO / 2, y: (raio + FOLGA_CARTAO_PLANETA).toFixed(1), width: LARGURA_CAIXA_CARTAO, height: ALTURA_CAIXA_CARTAO });	// <foreignObject> deixa um pedaço de HTML (o cartão) dentro do SVG, logo embaixo do planeta
		caixaCartao.appendChild(linhaCartao);							// Coloca a linha (com o cartão) na caixa
		grupo.appendChild(caixaCartao);									// Coloca a caixa no grupo do planeta

		orbitasDesenhadas.push({										// Guarda o que o movimento precisa saber deste planeta
			grupo: grupo, cartao: cartao,								// Elemento do planeta e o cartão de nome que está dentro dele
			profundidade: 0,											// Distância até quem olha (o posicionarPlanetas atualiza a cada quadro)
			rx: raioOrbita, ry: raioOrbita * ACHATAMENTO,				// Raios da órbita
			cosseno: cosseno, seno: seno,								// Inclinação (já calculada)
			naFrente: null,												// Em que metade da órbita está (null = ainda não colocado numa camada)
			angulo0: p.angulo,											// Ângulo inicial
			velocidade: 2 * Math.PI / (PERIODO_ORBITA_INICIAL * Math.pow(raioOrbita / g.raios[0], 1.5))	// Radianos por segundo: órbitas maiores são mais lentas (3ª lei de Kepler: o período cresce com o raio elevado a 1,5)
		});
	});
	posicionarPlanetas();												// Coloca cada planeta no seu ponto e na camada certa (atrás ou na frente da estrela)
	pintarPlanetasEmFila(pinturas);										// Começa a pintar as texturas, uma por vez (uma lista nova cancela a pintura do sistema anterior)

	// Avisos: sistema vazio ou com mais planetas do que órbitas
	if (planetas.length === 0) {
		avisoPlanetas.textContent = "Este sistema ainda não tem planetas. Use o Cadastro para criar o primeiro.";	// Texto do aviso
		avisoPlanetas.hidden = false;									// Deixa o aviso visível
	} else if (planetas.length > desenhados.length) {
		avisoPlanetas.textContent = `${planetas.length - desenhados.length} planeta(s) não aparecem aqui (o limite é ${MAX_PLANETAS} por sistema).`;	// Texto do aviso
		avisoPlanetas.hidden = false;									// Deixa o aviso visível
	}
	controlarOrbitas();													// Liga o giro, se for o caso
}

// Função que prepara a tela do Sistema recebido (ela ainda pode estar escondida; o zoom decide quando aparece)
function mostrarSistemaNaTela(sistema) {
	sistemaMostrado = sistema;											// Guarda qual sistema está nesta tela
	tituloSistema.textContent = sistema.nome;							// Mostra o nome do sistema no título (textContent: texto seguro)
	renderizarFundoDoSistema(sistema);									// Desenha as estrelas de fundo (função do fundo.js)
	renderizarPlanetas(sistema);										// Desenha a estrela, as órbitas e os planetas
}