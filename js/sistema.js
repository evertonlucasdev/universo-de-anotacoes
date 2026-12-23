/* Tela do Sistema Solar: a miniatura do sistema ampliada, com a estrela no centro e os planetas (um por anotação) girando devagar nas órbitas, cada um com um cartão de nome que o acompanha dentro do próprio desenho (usa util.js, sistemas.js, planetas.js, estrela.js, fundo.js e cartoes.js) */

/* ---------- Elementos e constantes ---------- */
const cenaSistema = document.querySelector("#cena-sistema");		// Tela do Sistema (SVG com a estrela, as órbitas e os planetas)
const camadaPlanetas = document.querySelector("#camada-planetas");	// <g> do SVG onde tudo é desenhado
const avisoPlanetas = document.querySelector("#aviso-planetas");	// <p> de aviso (sistema sem planetas ou com planetas demais)
const mapaSistema = document.querySelector("#mapa-sistema");		// <svg> da tela do Sistema (recebe a escala que mantém os cartões com o mesmo tamanho na tela)
const LARGURA_CAIXA_CARTAO = 1000;									// Largura (em unidades do mapa) da caixa que guarda o cartão de um planeta: folgada, o cartão fica no meio dela
const ALTURA_CAIXA_CARTAO = 200;									// Altura (em unidades do mapa) da mesma caixa
const FOLGA_CARTAO_PLANETA = 4;										// Espaço (em unidades do mapa) entre o planeta e o cartão embaixo dele
const ESCALA_SISTEMA = 13;											// Quantas vezes a miniatura do sistema cresce até esta tela (o zoom usa esse número)
const ESCALA_SISTEMA_EM_PE = 15;									// O mesmo com a tela em pé: as órbitas também ficam em pé e usam a altura toda
const ESCALA_PLANETA = 9;											// Quanto o planeta da miniatura (raio 2,4 a 4,2) cresce nesta tela (um pouco menos que o resto, para não ficar enorme)
const ESCALA_PLANETA_EM_PE = 12;									// O mesmo com a tela em pé (o mapa inteiro fica menor na tela, então os planetas crescem um pouco)
const RAIO_DA_ESTRELA = 60;											// Raio da esfera da estrela, em unidades do mapa (maior que os planetas); com a tela em pé ele cresce junto com o sistema
const MARGEM_CARTAO_PLANETA = 6;									// Distância mínima (em pixels) entre o cartão de um planeta e a borda da área dos cartões
const MAPA_APERTADO = 0.5;											// Com menos pixels que isto por unidade do mapa, ele está pequeno na tela (todo celular), e os cartões se afastam do centro
const FAIXA_DO_CENTRO = 0.13;										// A esta distância do centro (em partes da largura do mapa), o cartão já está todo puxado para o lado de fora
const PUXAO_DO_CARTAO = 0.85;										// Quanto da metade do cartão é puxado para fora (1: o cartão começaria exatamente embaixo do meio do planeta)
const PERIODO_ORBITA_INICIAL = 360;									// Segundos que o planeta da órbita mais próxima leva para dar uma volta (os de fora são mais lentos)
const OPACIDADE_DO_BRILHO = 0.94;									// Opacidade do brilho em volta da estrela central (0,94: quase total, só um pouco mais suave)

/* ---------- Estado ---------- */
let sistemaMostrado = null;											// Sistema que a tela do Sistema mostra (ou mostrou por último); null se ainda nenhum
let orbitasDesenhadas = [];											// Dados de cada planeta desenhado (órbita, ângulo, velocidade e o elemento)
let tempoOrbital = 0;												// Segundos de "tempo dos planetas" (só avança enquanto as órbitas giram)
let ultimoQuadro = 0;												// Hora do quadro anterior da animação (0 = a animação acabou de começar)
let quadroOrbitas = null;											// Número do pedido de animação em andamento (null = órbitas paradas)
let camadaAtras = null;												// <g> dos planetas que estão atrás da estrela (desenhado antes dela)
let camadaFrente = null;											// <g> dos planetas que estão na frente da estrela (desenhado depois dela)
let pixelPorUnidadeDoSistema = 1;									// Quantos pixels vale cada unidade do mapa (medido quando a tela aparece ou muda de tamanho)
let palcoDoSistema = null;											// Onde o palco está na janela (medido junto; null: ainda não mediu)
let areaDosPlanetas = null;											// Parte da janela onde os cartões podem ficar (medida junto; função areaDosCartoes, do cartoes.js)

/* ---------- Formato do mapa ---------- */
// Função que devolve o centro do mapa, onde fica a estrela (formatoDoMapa vem do espiral.js)
function centroDoSistema() {
	return { x: formatoDoMapa.largura / 2, y: formatoDoMapa.altura / 2 };	// O meio, em pé ou deitado
}

// Função que devolve quantas vezes a miniatura cresce até esta tela, no formato de agora do mapa
function escalaDoSistema() {
	return formatoDoMapa.emPe ? ESCALA_SISTEMA_EM_PE : ESCALA_SISTEMA;	// Escala do formato de agora
}

/* ---------- Parâmetros do sistema ---------- */
// Função que sorteia o "jeito" do sistema a partir do id dele; a ordem dos sorteios é a mesma da miniatura (sistemas.js), então a cor da estrela, a inclinação e o ponto de partida batem com ela
// A cor, o tamanho, a órbita e a posição de cada planeta vêm da vaga dele (as mesmas funções da miniatura, no sistemas.js), então não mudam quando outras anotações são criadas ou apagadas
function parametrosDoSistema(sistema, desenhados) {
	const sorteio = criarSorteador(numeroDoId(sistema.id));				// Mesmo sorteador da miniatura
	const corEstrela = CORES_ESTRELAS[Math.floor(sorteio() * CORES_ESTRELAS.length)];	// Cor da estrela (mesma da miniatura)
	const inclinacao = inclinacaoNaTela((sorteio() - 0.5) * 80);		// Inclinação das órbitas (a mesma da miniatura; função do sistemas.js)
	const escala = escalaDoSistema();									// Quanto a miniatura cresce nesta tela
	const partida = sorteio() * 2 * Math.PI;							// Ponto de partida do sistema (o mesmo da miniatura)
	const quantidadeAneis = quantidadeDeOrbitas(desenhados);			// Número de órbitas: até a mais distante que algum planeta usa (função do sistemas.js, a mesma da miniatura)
	const raios = [];													// Raio horizontal de cada órbita, já ampliado
	for (let i = 0; i < quantidadeAneis; i++) {							// Para cada órbita
		raios.push(RAIOS_ORBITAS[i] * escala);							// Mesmo raio da miniatura, vezes a escala
	}
	// Órbita, cor, tamanho e ângulo inicial de cada planeta, todos vindos da vaga (planetas da mesma órbita ficam sempre a 90° ou mais um do outro, então não precisam ser espalhados)
	const planetas = desenhados.map(function (planeta) {				// Para cada planeta, na mesma ordem da lista recebida
		const aparencia = aparenciaDaVaga(planeta.vaga);				// Cor e tamanho da vaga
		return { vaga: planeta.vaga, orbita: posicaoDaVaga(planeta.vaga).orbita, angulo: anguloDaVaga(partida, planeta.vaga), cor: aparencia.cor, tamanho: aparencia.tamanho };	// Guarda o planeta
	});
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
	const centro = centroDoSistema();									// Onde fica a estrela
	orbitasDesenhadas.forEach(function (o) {	// Para cada planeta
		const angulo = o.angulo0 + o.velocidade * tempoOrbital;			// Ângulo atual: o inicial mais o que já andou
		const ex = o.rx * Math.cos(angulo);								// Posição na elipse sem inclinação (horizontal)
		const ey = o.ry * Math.sin(angulo);								// Posição na elipse sem inclinação (vertical)
		const x = centro.x + ex * o.cosseno - ey * o.seno;		// Gira pela inclinação e leva para o centro (horizontal)
		const y = centro.y + ex * o.seno + ey * o.cosseno;		// Gira pela inclinação e leva para o centro (vertical)
		o.grupo.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);	// Move o planeta (o cartão de nome está dentro do grupo e vai junto)
		ajustarCartaoDoPlaneta(o, x, y, centro.x);						// Com o mapa pequeno na tela, o cartão se afasta do centro; ele nunca sai da tela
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
}

// Função que desloca o cartão do planeta em relação ao lugar normal dele (centralizado embaixo do planeta), em pixels da tela
// Com o mapa pequeno na tela, puxa o cartão para o lado de fora do sistema: assim os nomes dos dois lados não se encontram no meio; em qualquer tamanho, segura o cartão dentro da tela
// "x" e "y" são onde o planeta está no mapa e "centro" é o meio do mapa; o puxão cresce aos poucos com a distância do centro, então o cartão desliza em vez de pular
function ajustarCartaoDoPlaneta(o, x, y, centro) {
	if (!areaDosPlanetas) return;										// Tela ainda não medida: o cartão fica no lugar normal
	// Mede o cartão uma vez, quando ele já está à mostra (escondido, a medida é zero)
	if (!o.larguraDoCartao) {
		o.larguraDoCartao = o.cartao.offsetWidth;						// Largura
		o.alturaDoCartao = o.cartao.offsetHeight;						// Altura
	}
	const meia = o.larguraDoCartao / 2;									// Metade da largura do cartão
	const meio = palcoDoSistema.esquerda + x * pixelPorUnidadeDoSistema;	// Meio do planeta, em pixels da janela
	const alto = palcoDoSistema.topo + (y + o.descida) * pixelPorUnidadeDoSistema;	// Alto do cartão, logo abaixo do planeta
	const forca = pixelPorUnidadeDoSistema < MAPA_APERTADO || formatoDoMapa.emPe ? PUXAO_DO_CARTAO : 0;	// Mapa grande: sem puxão
	const puxao = Math.max(-1, Math.min(1, (x - centro) / (FAIXA_DO_CENTRO * formatoDoMapa.largura))) * forca;	// Negativo: para a esquerda; positivo: para a direita
	const lado = Math.max(areaDosPlanetas.esquerda + MARGEM_CARTAO_PLANETA + meia, Math.min(areaDosPlanetas.direita - MARGEM_CARTAO_PLANETA - meia, meio + puxao * meia)) - meio;	// Puxa para fora e segura dentro da área, dos lados
	const pe = limiteDeBaixo(areaDosPlanetas, meio + lado - meia, meio + lado + meia) - MARGEM_CARTAO_PLANETA;	// Até onde o cartão pode descer: o pé da tela ou o alto do aviso (função do cartoes.js)
	const subida = Math.min(0, pe - o.alturaDoCartao - alto);			// Sobe só o que passar disso
	const texto = lado.toFixed(1) + "px, " + subida.toFixed(1) + "px";	// Os dois deslocamentos
	if (o.desvioEscrito === texto) return;								// Iguais aos últimos: não mexe no estilo
	o.cartao.style.setProperty("--desvio-x", lado.toFixed(1) + "px");	// O CSS usa estes números para deslocar o cartão
	o.cartao.style.setProperty("--desvio-y", subida.toFixed(1) + "px");	// O mesmo, na vertical
	o.desvioEscrito = texto;											// Guarda o que escreveu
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
	palcoDoSistema = medirPalco();										// Onde o palco está e quanto vale cada unidade do mapa (função do cartoes.js)
	areaDosPlanetas = areaDosCartoes(avisoPlanetas);					// Parte da janela onde os cartões podem ficar (função do cartoes.js)
	pixelPorUnidadeDoSistema = palcoDoSistema.pixelPorUnidade || 1;		// "Pixels por unidade do mapa" de agora
	mapaSistema.style.setProperty("--escala-inversa", (1 / pixelPorUnidadeDoSistema).toFixed(4));	// O inverso desfaz a escala do mapa
}

// Função que põe os cartões dos planetas em dia com o tamanho da tela (chamada quando a tela do Sistema aparece ou a janela muda de tamanho)
function acertarCartoesDosPlanetas() {
	if (cenaSistema.hidden || orbitasDesenhadas.length === 0) return;	// Escondida ou sem planetas: nada a fazer (escondidos, os cartões não têm largura)
	atualizarEscalaDosCartoes();										// Tamanho dos cartões
	orbitasDesenhadas.forEach(function (o) { o.larguraDoCartao = 0; });	// As larguras podem ter mudado: mede de novo
	posicionarPlanetas();												// Põe planetas e cartões no lugar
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
	tempoOrbital = 0;													// Recomeça o tempo: os planetas entram onde estavam na miniatura
	const pinturas = [];												// Funções que pintam as texturas da estrela e dos planetas (rodam depois, uma por vez)

	const planetas = listarPlanetas(sistema.id);						// Anotações deste sistema (função do dados.js)
	const desenhados = planetasDesenhados(planetas);					// Só os planetas das vagas 1 a MAX_PLANETAS ganham órbita, na ordem das vagas (funções do sistemas.js)
	const g = parametrosDoSistema(sistema, desenhados);					// Aparência dos planetas, inclinação e raios das órbitas
	const centro = centroDoSistema();									// Onde fica a estrela
	const escala = escalaDoSistema();									// Quanto a miniatura cresce nesta tela
	const escalaDosPlanetas = formatoDoMapa.emPe ? ESCALA_PLANETA_EM_PE : ESCALA_PLANETA;	// O mesmo para os planetas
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
	const grupoOrbitas = elementoSvg("g", { transform: `translate(${centro.x} ${centro.y}) rotate(${g.inclinacao.toFixed(1)})` });	// Leva ao centro e inclina
	g.raios.forEach(function (rx) {	// Para cada órbita
		grupoOrbitas.appendChild(elementoSvg("ellipse", { class: "orbita-grande", rx: rx.toFixed(1), ry: (rx * ACHATAMENTO).toFixed(1) }));	// Elipse centrada na estrela (ACHATAMENTO vem do sistemas.js, o mesmo da miniatura)
	});
	camadaPlanetas.appendChild(grupoOrbitas);							// Coloca as órbitas na camada

	// Ordem de desenho (o que vem depois fica por cima): órbitas, planetas de trás, estrela e planetas da frente
	camadaAtras = elementoSvg("g");										// Camada dos planetas que passam atrás da estrela
	camadaPlanetas.appendChild(camadaAtras);							// Vem logo depois das órbitas, antes da estrela

	// Estrela no centro: halo, brilho e corpo
	const estrela = elementoSvg("g", { class: "estrela-central", transform: `translate(${centro.x} ${centro.y})` });	// Grupo da estrela, levado ao centro
	const dicaEstrela = elementoSvg("title");							// Dica ao deixar o mouse parado sobre a estrela
	dicaEstrela.textContent = sistema.nome;								// Nome do sistema (textContent: texto seguro)
	estrela.appendChild(dicaEstrela);									// Coloca a dica na estrela
	const rHalo = 10 * escala * 1.5;									// Raio do halo (1,5 vez o brilho)
	const rBrilho = 10 * escala;										// Raio do brilho (o da miniatura, ampliado)
	const rCorpo = 5.5 * escala * 1.3;									// Raio do corpo (o da miniatura, ampliado, com a borda suave)
	const halo = elementoSvg("circle", { r: rHalo, fill: `url(#${idHalo})` });			// Halo grande
	const brilho = elementoSvg("circle", { r: rBrilho, opacity: OPACIDADE_DO_BRILHO, fill: `url(#${idBrilho})` });	// Brilho em volta do corpo (com a opacidade fixa)
	const corpo = elementoSvg("circle", { r: rCorpo, fill: `url(#${idCorpo})` });		// Corpo da estrela
	const rSol = RAIO_DA_ESTRELA * escala / ESCALA_SISTEMA;			// Raio da esfera texturizada da estrela, em unidades do mapa
	const sol = criarEstrelaSvg(sistema.id, g.corEstrela, rSol);		// Esfera da estrela com granulação (função do estrela.js)
	pinturas.push(sol.pintar);											// A estrela é a primeira a ser pintada (é o que mais aparece)
	estrela.append(halo, brilho, corpo, sol.imagem);					// Coloca halo, brilho, corpo e a esfera texturizada na estrela, do fundo para a frente
	camadaPlanetas.appendChild(estrela);								// Coloca a estrela na camada

	camadaFrente = elementoSvg("g");									// Camada dos planetas que passam na frente da estrela
	camadaPlanetas.appendChild(camadaFrente);							// Vem depois da estrela, por cima dela

	// Planetas: um por anotação, cada um na sua órbita
	desenhados.forEach(function (planeta, i) {	// Para cada planeta
		const p = g.planetas[i];										// Cor, tamanho e ângulo inicial sorteados
		const raio = p.tamanho * escalaDosPlanetas;						// Raio do planeta na tela
		const raioOrbita = g.raios[p.orbita];							// Raio horizontal da órbita deste planeta
		const desenho = criarPlanetaSvg("vaga-" + p.vaga, p.cor, raio);	// Planeta em SVG: esfera de base, textura, anéis e contorno de foco (função do planetas.js); a semente dos detalhes é a vaga, então o planeta de cada vaga é igual em qualquer sistema
		desenho.defs.forEach(function (definicao) { definicoes.appendChild(definicao); });	// Guarda os degradês e recortes do planeta nas definições
		pinturas.push(desenho.pintar);									// A textura é pintada depois, um planeta por vez (assim a tela não trava)

		const grupo = elementoSvg("a", { class: "planeta", href: "anotacao.html?planeta=" + encodeURIComponent(planeta.id), "data-planeta-id": planeta.id });	// Link do planeta: clicar nele (ou no cartão, ou Enter com o foco nele) abre a página da anotação (a posição vem do posicionarPlanetas)
		const dica = elementoSvg("title");								// Dica com o nome inteiro
		dica.textContent = planeta.nome;								// Nome da anotação (textContent: texto seguro)
		grupo.appendChild(dica);										// Coloca a dica no planeta
		grupo.appendChild(elementoSvg("circle", { class: "area", r: (raio * desenho.extensao + 10).toFixed(1) }));	// Área invisível maior, para o mouse acertar com facilidade
		desenho.camadas.forEach(function (camada) { grupo.appendChild(camada); });	// Camadas do planeta, do fundo para a frente: anéis de trás, corpo, textura, anéis da frente e contorno de foco
		// Cartão com o nome, DENTRO do grupo do planeta: assim ele anda com o planeta e é desenhado na mesma profundidade (a estrela e os planetas que passam na frente o escondem)
		const cartao = criarCartao(planeta.nome, "");					// Cartão só com o nome (função do cartoes.js; o CSS corta nomes muito longos com "…")
		const linhaCartao = document.createElement("div");				// Linha que centraliza o cartão na caixa
		linhaCartao.className = "cartao-linha";							// Classe para o CSS estilizar
		linhaCartao.appendChild(cartao);								// Coloca o cartão na linha
		const caixaCartao = elementoSvg("foreignObject", { class: "cartao-planeta", x: -LARGURA_CAIXA_CARTAO / 2, y: (raio + FOLGA_CARTAO_PLANETA).toFixed(1), width: LARGURA_CAIXA_CARTAO, height: ALTURA_CAIXA_CARTAO });	// <foreignObject> deixa um pedaço de HTML (o cartão) dentro do SVG, logo embaixo do planeta
		caixaCartao.appendChild(linhaCartao);							// Coloca a linha (com o cartão) na caixa
		grupo.appendChild(caixaCartao);									// Coloca a caixa no grupo do planeta

		orbitasDesenhadas.push({										// Guarda o que o movimento precisa saber deste planeta
			grupo: grupo, cartao: cartao,								// Elemento do planeta e o cartão de nome que está dentro dele
			descida: raio + FOLGA_CARTAO_PLANETA,						// Distância do meio do planeta até o alto do cartão, em unidades do mapa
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
		preencherAviso(avisoPlanetas, "Este sistema ainda não tem anotações.", [	// Frase e botão (função do lista.js)
			{ texto: "Criar a primeira anotação", acao: "nova-anotacao", principal: true }	// Cria e abre a anotação com o cursor no nome (edicao.js)
		]);
	} else if (planetas.length > desenhados.length) {
		const faltam = planetas.length - desenhados.length;				// Quantas anotações ficaram sem planeta
		avisoPlanetas.textContent = textoSoNaLista(faltam, "anotação", "anotações");	// Texto do aviso (função do cartoes.js)
		avisoPlanetas.hidden = false;									// Deixa o aviso visível
	}
	controlarOrbitas();													// Liga o giro, se for o caso
}

// Função que prepara a tela do Sistema recebido (ela ainda pode estar escondida; o zoom decide quando aparece)
function mostrarSistemaNaTela(sistema) {
	sistemaMostrado = sistema;											// Guarda qual sistema está nesta tela (a barra do topo lê o nome daqui)
	renderizarFundoDoSistema(sistema);									// Desenha as estrelas de fundo (função do fundo.js)
	renderizarPlanetas(sistema);										// Desenha a estrela, as órbitas e os planetas
}