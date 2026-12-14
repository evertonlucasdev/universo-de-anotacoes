/* Desenha os sistemas solares (miniaturas) da galáxia mostrada, cada um num ponto dos braços da espiral, e o cartão de vidro que aparece ao passar o mouse neles (usa util.js, espiral.js e cartoes.js) */

/* ---------- Elementos e constantes ---------- */
const camadaSistemas = document.querySelector("#camada-sistemas");	// <g> do SVG onde as miniaturas são desenhadas
const avisoSistemas = document.querySelector("#aviso-sistemas");	// <p> que avisa quando faltam pontos para os sistemas
const camadaCartaoSistema = document.querySelector("#cartoes-galaxia");	// <div> onde fica o cartão de vidro de dica
const CORES_ESTRELAS = ["#9fc8ff", "#fff1c1", "#ffb766", "#ff93b8", "#c3a6ff"];			// Estrelas: azul, amarela, laranja, rosa e violeta
const CORES_PLANETAS = ["#d9c7a3", "#7fb0d9", "#c97d6a", "#9cc9a1", "#e3d27a", "#b3a1d6"];	// Planetas: areia, azul, ferrugem, verde, ocre e lilás
const RAIOS_ORBITAS = [20, 31, 42];		// Raio horizontal de cada órbita (da mais próxima da estrela à mais distante)
const ACHATAMENTO = 0.42;				// Quanto a órbita é achatada na vertical (1 seria um círculo)
const MAX_PLANETAS = 12;				// Máximo de planetas desenhados por sistema (a contagem real continua certa)

/* ---------- Pulsar da estrela ---------- */
// Função que embaralha bem um número inteiro e devolve um número entre 0 e 1 (ids parecidos dão resultados bem diferentes; o sorteador do util.js não faz isso nos primeiros números)
function embaralhar(numero) {
	let n = Math.imul(numero ^ (numero >>> 16), 0x45d9f3b);			// 1ª mistura: multiplica e junta as metades do número
	n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);						// 2ª mistura: repete, para os bits se espalharem
	return ((n ^ (n >>> 16)) >>> 0) / 4294967296;					// Mistura final e conversão para um número entre 0 e 1
}

// Função que define o ritmo do pulsar de uma estrela a partir do id do sistema: cada estrela tem o seu período e começa numa fase diferente, para não pulsarem todas juntas
// (a miniatura usa isto no CSS e a tela do Sistema usa o mesmo período, então a estrela mantém o ritmo quando o zoom chega nela)
function pulsoDoSistema(id) {
	const base = numeroDoId(id);										// Número do id (função do util.js)
	const periodo = 4 + embaralhar(base + 313) * 2.5;				// Segundos de um pulsar completo, entre 4 e 6,5
	const atraso = -embaralhar(base + 977) * periodo;				// Atraso negativo: a animação já começa no meio do ciclo, numa fase sorteada
	return { periodo: periodo, atraso: atraso };					// Devolve o ritmo
}

/* ---------- Aparência dos planetas ---------- */
// Função que define a aparência de um planeta (cor e tamanho) a partir do id da própria anotação: criar ou apagar outras anotações não muda o jeito dele
// (a miniatura usa isto e a tela do Sistema usa o mesmo, então o planeta mantém a aparência quando o zoom chega nele; na tela do Sistema, a cor também decide o tipo do planeta)
function aparenciaDoPlaneta(id) {
	const base = numeroDoId(String(id));								// Número do id (função do util.js; o String garante que funciona mesmo se o id for um número)
	const cor = CORES_PLANETAS[Math.floor(embaralhar(base + 4177) * CORES_PLANETAS.length)];	// Cor sorteada pelo id (o embaralhar faz ids parecidos darem cores bem diferentes)
	const tamanho = 2.4 + embaralhar(base + 8209) * 1.8;				// Raio na miniatura, entre 2.4 e 4.2 (a mesma faixa de antes)
	return { cor: cor, tamanho: tamanho };								// Devolve a aparência
}

/* ---------- Desenho de um sistema ---------- */
// Função que monta a miniatura de um sistema solar: estrela com brilho, órbitas e um planeta por anotação
function criarSistemaSvg(sistema, planetas, ponto, galaxiaId) {
	const sorteio = criarSorteador(numeroDoId(sistema.id));			// Sorteador próprio deste sistema (o visual nunca muda entre recarregamentos)
	const corEstrela = CORES_ESTRELAS[Math.floor(sorteio() * CORES_ESTRELAS.length)];	// Cor da estrela, escolhida pelo sorteio
	const inclinacao = (sorteio() - 0.5) * 80;						// Inclinação das órbitas, entre -40 e +40 graus
	const desenhados = planetas.slice(0, MAX_PLANETAS);				// Só os primeiros planetas aparecem na miniatura
	const quantidadeAneis = Math.min(RAIOS_ORBITAS.length, Math.max(1, desenhados.length));	// Número de órbitas: de 1 até 3, conforme os planetas
	const idBrilho = "brilho-" + sistema.id;						// Id do degradê do brilho (um por sistema)
	const idSombra = "sombra-" + sistema.id;						// Id do degradê da sombra (um por sistema)

	// Grupo externo: só leva o sistema até o seu ponto no mapa
	const posicao = elementoSvg("g", { transform: `translate(${ponto.x} ${ponto.y})` });	// Move a origem (0,0) para o ponto do slot
	// Link do sistema: recebe o hover, o cursor e o clique (o navegacao.js intercepta o clique para fazer o zoom; o href real serve para o teclado e para abrir em nova aba)
	const grupo = elementoSvg("a", { class: "sistema", href: "index.html?galaxia=" + encodeURIComponent(galaxiaId) + "&sistema=" + encodeURIComponent(sistema.id), "data-sistema-id": sistema.id, "data-nome": sistema.nome, "data-quantidade": planetas.length });	// <a> do SVG: clicável e acessível pelo teclado (o nome e a quantidade alimentam o cartão de dica)
	posicao.appendChild(grupo);										// Coloca o grupo do sistema dentro do grupo de posição
	const pulso = pulsoDoSistema(sistema.id);						// Ritmo do pulsar desta estrela
	grupo.style.setProperty("--pulso-periodo", pulso.periodo.toFixed(2) + "s");	// Variável do CSS: duração do pulsar (o app.css usa)
	grupo.style.setProperty("--pulso-atraso", pulso.atraso.toFixed(2) + "s");	// Variável do CSS: atraso (negativo) que define a fase inicial

	// Nome acessível do link (lido por leitores de tela; o nome que se vê fica no cartão de dica)
	grupo.setAttribute("aria-label", `${sistema.nome} — ${textoDaQuantidade(planetas.length, "nenhuma anotação", "1 anotação", "anotações")}`);	// Nome do sistema e quantidade de anotações (setAttribute: texto seguro)

	// Os dois degradês (brilho colorido e sombra escura) ficam em <defs>, que guarda coisas usadas mas não desenhadas direto
	const definicoes = elementoSvg("defs");							// Cria o <defs>
	definicoes.appendChild(criarDegrade(idBrilho, corEstrela, "0.9", "0.3"));	// Brilho: cor da estrela, forte no centro
	definicoes.appendChild(criarDegrade(idSombra, "#000", "0.45", "0.28"));	// Sombra: preto, para a miniatura aparecer mesmo sobre áreas claras
	grupo.appendChild(definicoes);									// Coloca as definições dentro do grupo

	// Área invisível maior que a miniatura, para o mouse acertar o sistema com facilidade
	grupo.appendChild(elementoSvg("circle", { class: "area", r: RAIOS_ORBITAS[RAIOS_ORBITAS.length - 1] + 6 }));	// Círculo transparente que cobre as órbitas
	// Sombra: círculo escuro e suave por baixo de tudo, que dá contraste sobre o fundo claro
	grupo.appendChild(elementoSvg("circle", { class: "sombra", r: 48, fill: `url(#${idSombra})` }));				// Mancha escura que some nas bordas
	// Brilho: círculo grande preenchido com o degradê da cor da estrela, dentro de um grupo que pulsa (o CSS anima o grupo; o brilho continua cuidando do hover)
	const grupoPulso = elementoSvg("g", { class: "pulso" });		// Grupo que cresce e encolhe, mudando um pouco a intensidade
	grupoPulso.appendChild(elementoSvg("circle", { class: "brilho", r: 26, fill: `url(#${idBrilho})` }));			// Halo luminoso em volta da estrela
	grupo.appendChild(grupoPulso);									// Coloca o grupo do pulsar dentro do sistema

	// Órbitas e planetas ficam num grupo inclinado, para as órbitas e os planetas girarem juntos
	const orbitas = elementoSvg("g", { transform: `rotate(${inclinacao.toFixed(1)})` });	// Gira o grupo pela inclinação sorteada
	grupo.appendChild(orbitas);										// Coloca o grupo das órbitas dentro do sistema

	// Desenha cada órbita (elipse achatada) em volta da estrela
	for (let i = 0; i < quantidadeAneis; i++) {
		const rx = RAIOS_ORBITAS[i];									// Raio horizontal desta órbita
		orbitas.appendChild(elementoSvg("ellipse", { class: "orbita", rx: rx, ry: (rx * ACHATAMENTO).toFixed(1) }));	// Elipse centrada na estrela
	}

	// Desenha um planeta para cada anotação, espalhando-os pelas órbitas
	desenhados.forEach((planeta, i) => {
		const rx = RAIOS_ORBITAS[i % quantidadeAneis];					// Escolhe a órbita revezando entre as disponíveis
		const angulo = sorteio() * 2 * Math.PI;							// Posição do planeta na órbita (ângulo sorteado)
		sorteio();														// Descarta o número que antes sorteava a cor (assim os ângulos de todos os planetas continuam os mesmos de antes)
		sorteio();														// Descarta o número que antes sorteava o tamanho
		const { cor, tamanho } = aparenciaDoPlaneta(planeta.id);		// Cor e tamanho vêm do id do próprio planeta (e não da posição dele na lista)
		orbitas.appendChild(elementoSvg("circle", {
			class: "planeta",											// Classe para estilizar os planetas no CSS
			"data-planeta-id": planeta.id,								// Guarda o id da anotação para uso futuro
			cx: (rx * Math.cos(angulo)).toFixed(1),						// Posição horizontal na elipse
			cy: (rx * ACHATAMENTO * Math.sin(angulo)).toFixed(1),		// Posição vertical na elipse (achatada)
			r: tamanho.toFixed(1),										// Tamanho do planeta
			fill: cor													// Cor do planeta
		}));
	});

	// Estrela: círculo colorido com um centro branco, desenhado por cima de tudo
	grupo.appendChild(elementoSvg("circle", { class: "estrela", r: 5.5, fill: corEstrela }));	// Corpo da estrela
	grupo.appendChild(elementoSvg("circle", { r: 2.6, fill: "#fff" }));					// Centro branco e quente da estrela

	return posicao;	// Devolve o sistema pronto para ser colocado no mapa
}

/* ---------- Desenho de todos os sistemas ---------- */
// Função que desenha, na camada do mapa, os sistemas da galáxia recebida
function renderizarSistemas(galaxia) {
	esconderCartaoDoSistema();			// Esconde o cartão de dica (o sistema que ele mostrava pode não existir mais)
	camadaSistemas.replaceChildren();	// Limpa a camada antes de desenhar
	avisoSistemas.hidden = true;		// Esconde o aviso (só reaparece se faltar ponto)

	if (!galaxia) return;				// Sem galáxia, não há o que desenhar

	const sistemas = listarSistemas(galaxia.id);	// Sistemas desta galáxia (função do dados.js)
	const p = parametrosDaGalaxia(galaxia.id);		// "Jeito" da galáxia (o mesmo do fundo e da miniatura do Universo)
	const pontos = posicoesDosSistemas(p, geometriaDaGalaxia(p));	// Pontos sobre os braços onde os sistemas ficam (função do espiral.js)

	// O 1º sistema vai no 1º ponto dos braços, o 2º no 2º ponto, e assim por diante
	sistemas.forEach((sistema, i) => {
		const ponto = pontos[i];			// Ponto reservado para este sistema
		if (!ponto) return;				// Sem ponto sobrando, o sistema não é desenhado
		const planetas = listarPlanetas(sistema.id);	// Anotações deste sistema (função do dados.js)
		camadaSistemas.appendChild(criarSistemaSvg(sistema, planetas, ponto, galaxia.id));	// Desenha a miniatura e coloca no mapa
	});

	const semPonto = sistemas.length - pontos.length;	// Quantos sistemas ficaram sem ponto
	// Se faltou ponto, mostra o aviso
	if (semPonto > 0) {
		avisoSistemas.textContent = `${semPonto} sistema(s) sem posição nos braços da galáxia.`;	// Texto do aviso
		avisoSistemas.hidden = false;	// Deixa o aviso visível
	}
}

/* ---------- Cartão de dica ---------- */
// O cartão de vidro é um só: aparece embaixo do sistema que está com o mouse (ou o teclado) e some quando eles saem
const cartaoDoSistema = criarCartao("", "");						// Cartão vazio (o texto é escrito a cada vez que ele aparece; função do cartoes.js)
cartaoDoSistema.hidden = true;										// Começa escondido
camadaCartaoSistema.appendChild(cartaoDoSistema);					// Coloca o cartão na sua camada

// Função que mostra o cartão do sistema recebido (o <a> do mapa), logo embaixo da área dele
function mostrarCartaoDoSistema(link) {
	const quantidade = Number(link.getAttribute("data-quantidade"));	// Quantas anotações o sistema tem
	preencherCartao(cartaoDoSistema, link.getAttribute("data-nome"), textoDaQuantidade(quantidade, "Nenhuma anotação", "1 anotação", "anotações"));	// Escreve o nome e a quantidade (função do cartoes.js)
	mostrarCartaoJuntoDe(cartaoDoSistema, link.querySelector(".area").getBoundingClientRect());	// Mostra o cartão embaixo da área do sistema (função do cartoes.js)
}

// Função que esconde o cartão de dica
function esconderCartaoDoSistema() {
	cartaoDoSistema.hidden = true;									// Esconde
}

// Mouse ou teclado chegou num sistema: mostra o cartão dele
function aoEntrarNoSistema(evento) {
	const link = evento.target.closest("a.sistema");				// Sistema sob o mouse (ou null)
	if (link) mostrarCartaoDoSistema(link);							// Mostra o cartão
}

// Mouse ou teclado saiu de um sistema: esconde o cartão (a menos que só tenha passado de uma parte do sistema para outra)
function aoSairDoSistema(evento) {
	const link = evento.target.closest("a.sistema");				// Sistema que ficou para trás (ou null)
	if (!link) return;												// Não era um sistema: ignora
	if (evento.relatedTarget && link.contains(evento.relatedTarget)) return;	// Continua dentro do mesmo sistema: mantém o cartão
	esconderCartaoDoSistema();										// Saiu de verdade: esconde
}

camadaSistemas.addEventListener("pointerover", aoEntrarNoSistema);	// Mouse entrou
camadaSistemas.addEventListener("pointerout", aoSairDoSistema);		// Mouse saiu
camadaSistemas.addEventListener("focusin", aoEntrarNoSistema);		// Teclado chegou
camadaSistemas.addEventListener("focusout", aoSairDoSistema);		// Teclado saiu