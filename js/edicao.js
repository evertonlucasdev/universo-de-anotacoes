/* Criar, renomear e apagar no próprio lugar (no lugar da antiga página Cadastro)
   - Galáxia e sistema novos ganham o nome numa janelinha e já abrem; anotação nova nasce com o nome "Nova anotação" e abre com o cursor no nome
   - Renomear e apagar a galáxia ou o sistema mostrado ficam no menu ⋮; apagar pergunta antes e diz o que vai junto
   - Apagar uma anotação é na página dela, sem pergunta: ela volta para cá e o aviso "Desfazer" (desfazer.js) aparece no pé da tela
   Usa dados.js, lista.js, desfazer.js e navegacao.js (as funções deles só são chamadas depois de a página carregar) */

/* ---------- Elementos e constantes ---------- */
const janelaNome = document.querySelector("#janela-nome");			// Janelinha do nome (criar ou renomear)
const formNome = document.querySelector("#form-nome");				// Formulário dela (o Enter do campo envia)
const tituloJanelaNome = document.querySelector("#janela-nome-titulo");	// Título: "Nova galáxia", "Renomear sistema"...
const campoDoNome = document.querySelector("#campo-nome");			// Campo do nome
const erroDoNome = document.querySelector("#erro-nome");			// Mensagem de problema, embaixo do campo
const dicaDoNome = document.querySelector("#dica-nome");			// Exemplo do que escrever (só ao criar)
const botaoConfirmarNome = document.querySelector("#confirmar-nome");	// Botão "Criar" ou "Salvar"
const botaoCancelarNome = document.querySelector("#cancelar-nome");	// Botão "Cancelar"
const janelaApagar = document.querySelector("#janela-apagar");		// Janelinha de confirmação para apagar
const tituloJanelaApagar = document.querySelector("#janela-apagar-titulo");	// Pergunta
const textoJanelaApagar = document.querySelector("#janela-apagar-texto");	// O que vai ser apagado
const erroDoApagar = document.querySelector("#erro-apagar");		// Mensagem de problema
const botaoConfirmarApagar = document.querySelector("#confirmar-apagar");	// Botão "Apagar galáxia" ou "Apagar sistema"
const botaoCancelarApagar = document.querySelector("#cancelar-apagar");	// Botão "Cancelar"
const NOME_NOVA_ANOTACAO = "Nova anotação";							// Nome que uma anotação recém-criada recebe (a página dela abre com esse nome selecionado, para trocar)
const ERRO_DE_ARMAZENAMENTO = "Não foi possível salvar: o armazenamento do navegador está cheio ou bloqueado.";	// Mensagem quando o localStorage recusa a gravação

// Textos da janelinha do nome em cada uso
const TEXTOS_DO_NOME = {
	"nova-galaxia": { titulo: "Nova galáxia", dica: "Por exemplo: Faculdade, Trabalho ou Vida pessoal.", botao: "Criar" },
	"novo-sistema": { titulo: "Novo sistema", dica: "Por exemplo: um período, uma matéria ou um projeto.", botao: "Criar" },
	"renomear-galaxia": { titulo: "Renomear galáxia", dica: "", botao: "Salvar" },
	"renomear-sistema": { titulo: "Renomear sistema", dica: "", botao: "Salvar" }
};

/* ---------- Estado ---------- */
let pedidoDoNome = null;											// O que a janelinha do nome vai fazer: { tipo, id } (tipo é uma chave de TEXTOS_DO_NOME)
let pedidoDoApagar = null;											// O que a janelinha de apagar vai apagar: { tipo: "galaxia" ou "sistema", id }

/* ---------- Teclado do celular ---------- */
// Função que mede a parte da tela que sobra visível (com o teclado aberto, ela encolhe) e passa para o CSS, que limita a altura das janelinhas a ela
function medirAlturaVisivel() {
	const altura = window.visualViewport ? window.visualViewport.height : window.innerHeight;	// Altura visível agora (sem visualViewport, a da janela)
	document.documentElement.style.setProperty("--altura-visivel", Math.round(altura) + "px");	// Variável lida pelo base.css
}

// Enquanto uma janelinha está aberta, acompanha o teclado subindo e descendo (fechada, não mede nada)
if (window.visualViewport) {
	window.visualViewport.addEventListener("resize", function () {	// O teclado abriu ou fechou (ou a página foi ampliada com os dedos)
		if (janelaNome.open || janelaApagar.open) medirAlturaVisivel();	// Só importa com uma janelinha aberta
	});
}

// Função que abre uma janelinha (as duas daqui): fecha o menu antes, para o foco voltar ao botão ⋮ quando a janelinha fechar
function abrirJanela(janela) {
	encerrarTransicao();											// Termina um zoom em andamento: o lugar mostrado fica certo (função do navegacao.js)
	if (menuOpcoes.open) menuOpcoes.close();						// Fecha o menu, se a janelinha foi pedida por ele (menuOpcoes vem do navegacao.js)
	medirAlturaVisivel();											// Mede a parte visível da tela agora
	janela.showModal();												// Abre por cima de tudo (o navegador prende o foco nela e fecha com Esc e com o voltar do Android)
}

// Toque no fundo escurecido (fora do conteúdo) fecha a janelinha, como no menu; o toque cai na própria janelinha só quando é fora do conteúdo dela
[janelaNome, janelaApagar].forEach(function (janela) {
	janela.addEventListener("click", function (evento) {			// Evento de clique na janelinha
		if (evento.target === janela) janela.close();				// Fora do conteúdo: fecha
	});
});

/* ---------- Janelinha do nome ---------- */
// Função que mostra (ou esconde, com texto vazio) a mensagem de problema embaixo do campo
function mostrarErroDoNome(texto) {
	erroDoNome.textContent = texto;									// Mensagem (texto seguro)
	erroDoNome.hidden = texto === "";								// Visível só com texto
	if (texto === "") campoDoNome.removeAttribute("aria-invalid");	// Sem problema: borda normal
	else campoDoNome.setAttribute("aria-invalid", "true");			// Com problema: borda âmbar e aviso aos leitores de tela
}

// Função que abre a janelinha do nome; "tipo" é uma chave de TEXTOS_DO_NOME, "id" é a galáxia (para um sistema novo) ou o que será renomeado
function abrirJanelaDoNome(tipo, id, nomeAtual) {
	const textos = TEXTOS_DO_NOME[tipo];							// Textos deste uso
	pedidoDoNome = { tipo: tipo, id: id };							// Guarda o que fazer ao confirmar
	tituloJanelaNome.textContent = textos.titulo;					// Título
	dicaDoNome.textContent = textos.dica;							// Exemplo
	dicaDoNome.hidden = textos.dica === "";							// Ao renomear não há exemplo
	botaoConfirmarNome.textContent = textos.botao;					// "Criar" ou "Salvar"
	campoDoNome.value = nomeAtual || "";							// Nome atual (vazio ao criar)
	mostrarErroDoNome("");											// Sem problema do uso anterior
	abrirJanela(janelaNome);										// Abre (o foco vai para o campo, o primeiro item focável)
	campoDoNome.focus();											// Garante o foco no campo
	campoDoNome.select();											// Ao renomear, o nome inteiro fica selecionado, para digitar por cima
}

// Função que confere o nome e faz o que a janelinha pediu: cria (e abre) ou renomeia
function confirmarNome() {
	const pedido = pedidoDoNome;									// O que fazer
	if (!pedido) return;											// Nada pedido: nada a fazer
	const nome = limparNome(campoDoNome.value);						// Nome sem espaços nas pontas (função do dados.js)
	// Nome vazio não vale: avisa embaixo do campo e fica na janelinha
	if (nome === "") {
		mostrarErroDoNome("Escreva um nome.");						// Mensagem
		campoDoNome.focus();										// O foco volta ao campo
		return;														// Fica aqui
	}
	let resultado = null;											// O que foi criado ou renomeado (null se sumiu em outra aba)
	// O localStorage pode recusar a gravação (por exemplo, se estiver cheio)
	try {
		if (pedido.tipo === "nova-galaxia") resultado = criarGalaxia(nome);			// Cria a galáxia (funções do dados.js)
		if (pedido.tipo === "novo-sistema") resultado = criarSistema(pedido.id, nome);	// Cria o sistema na galáxia
		if (pedido.tipo === "renomear-galaxia") resultado = atualizarGalaxia(pedido.id, nome);	// Renomeia a galáxia
		if (pedido.tipo === "renomear-sistema") resultado = atualizarSistema(pedido.id, nome);	// Renomeia o sistema
	} catch (erro) {
		mostrarErroDoNome(ERRO_DE_ARMAZENAMENTO);					// Avisa embaixo do campo e fica na janelinha
		return;														// Nada mudou
	}
	pedidoDoNome = null;											// Este pedido já foi feito
	janelaNome.close();												// Fecha (o foco volta para onde estava antes)
	// A galáxia do sistema novo (ou o que seria renomeado) sumiu em outra aba: mostra como os dados estão de verdade
	if (!resultado) {
		atualizarDepoisDeMudar();									// Barra, lista e mapa com os dados de agora (função do navegacao.js)
		return;														// Nada mais a fazer
	}
	// Criou: já abre o lugar novo (o próximo passo costuma ser criar o que vai dentro dele)
	if (pedido.tipo === "nova-galaxia") {
		marcarMapaDesatualizado();									// O Universo ganhou uma galáxia (função do navegacao.js)
		focarTituloNaTroca = true;									// O foco vai para o nome da galáxia nova, na barra (variável do lista.js)
		abrirGalaxia(resultado.id);									// Abre a galáxia nova, com zoom se o mapa estiver à vista
		return;
	}
	if (pedido.tipo === "novo-sistema") {
		marcarMapaDesatualizado();									// A galáxia ganhou um sistema
		focarTituloNaTroca = true;									// O foco vai para o nome do sistema novo, na barra
		abrirSistema(resultado.id);									// Abre o sistema novo
		return;
	}
	atualizarDepoisDeMudar();										// Renomeou: a barra, a lista e o mapa mostram o nome novo
}

// Envio do formulário (botão "Criar"/"Salvar" ou Enter no campo): confere e faz
formNome.addEventListener("submit", function (evento) {			// Evento de envio
	evento.preventDefault();										// Não recarrega a página nem fecha a janelinha sozinho
	confirmarNome();												// Confere e faz
});

// Digitou no campo depois de um problema: a mensagem some (o nome vai ser conferido de novo ao enviar)
campoDoNome.addEventListener("input", function () {				// Evento a cada letra
	if (!erroDoNome.hidden) mostrarErroDoNome("");					// Some com a mensagem
});

// Botão "Cancelar": fecha sem fazer nada
botaoCancelarNome.addEventListener("click", function () {			// Evento de clique
	janelaNome.close();												// Fecha
});

// Janelinha fechada (por Cancelar, Esc, voltar do Android ou toque fora): esquece o pedido
janelaNome.addEventListener("close", function () {					// Evento de fechar
	pedidoDoNome = null;											// Nada a fazer
});

/* ---------- Janelinha de apagar ---------- */
// Função que abre a pergunta para apagar o lugar mostrado ("galaxia" ou "sistema"), dizendo o nome e o que vai junto
function pedirApagarLugar(tipo) {
	const dados = carregar();										// Tudo o que está salvo (função do dados.js)
	const lugar = tipo === "galaxia" ? galaxiaMostrada : sistemaMostrado;	// O que vai ser apagado (variáveis do galaxia.js e do sistema.js)
	if (!lugar) return;												// Nada mostrado: nada a apagar
	// O que vai junto: os sistemas e as anotações de dentro
	const idsDosSistemas = tipo === "galaxia" ? dados.sistemas.filter(function (s) { return s.galaxiaId === lugar.id; }).map(function (s) { return s.id; }) : [lugar.id];	// Sistemas que vão embora
	const anotacoes = dados.planetas.filter(function (p) { return idsDosSistemas.includes(p.sistemaId); }).length;	// Anotações que vão embora
	const junto = [];												// Partes da frase "junto com..."
	if (tipo === "galaxia" && idsDosSistemas.length > 0) junto.push(textoDaQuantidade(idsDosSistemas.length, "", "1 sistema", "sistemas"));	// Sistemas (função do cartoes.js)
	if (anotacoes > 0) {
		junto.push(textoDaQuantidade(anotacoes, "", "1 anotação", "anotações"));	// Anotações
		junto.push(anotacoes === 1 ? "tudo o que há dentro dela" : "tudo o que há dentro delas");	// As notas, pastas e arquivos delas
	}
	// Enumeração em português: "a", "a e b", "a, b e c"
	const listaJunto = junto.length > 1 ? junto.slice(0, -1).join(", ") + " e " + junto[junto.length - 1] : junto.join("");
	// Monta a frase: o nome em destaque e o resto
	const nome = document.createElement("span");					// Nome do lugar
	nome.className = "janela-nome-do-item";							// Em destaque (base.css)
	nome.textContent = "“" + lugar.nome + "”";						// Nome entre aspas (texto seguro)
	const apagado = tipo === "galaxia" ? " será apagada para sempre" : " será apagado para sempre";	// Galáxia é palavra feminina; sistema, masculina
	const resto = apagado + (listaJunto ? ", junto com " + listaJunto : "") + ". Não dá para desfazer.";	// Resto da frase
	textoJanelaApagar.replaceChildren(nome, document.createTextNode(resto));	// Frase completa
	tituloJanelaApagar.textContent = tipo === "galaxia" ? "Apagar esta galáxia?" : "Apagar este sistema?";	// Pergunta
	botaoConfirmarApagar.textContent = tipo === "galaxia" ? "Apagar galáxia" : "Apagar sistema";	// O botão diz o que faz
	erroDoApagar.hidden = true;										// Sem problema do uso anterior
	pedidoDoApagar = { tipo: tipo, id: lugar.id };					// Guarda o que apagar ao confirmar
	abrirJanela(janelaApagar);										// Abre (o foco começa em "Cancelar")
	botaoCancelarApagar.focus();									// Garante o foco em "Cancelar": um Enter sem querer não apaga nada
}

// Botão "Apagar galáxia"/"Apagar sistema": apaga e sobe um nível
botaoConfirmarApagar.addEventListener("click", function () {		// Evento de clique
	const pedido = pedidoDoApagar;									// O que apagar
	if (!pedido) return;											// Nada pedido
	// O localStorage pode recusar a gravação
	try {
		if (pedido.tipo === "galaxia") deletarGalaxia(pedido.id);	// Apaga a galáxia, os sistemas, as anotações e o que há dentro delas (função do dados.js)
		else deletarSistema(pedido.id);								// Apaga o sistema e as anotações dele
	} catch (erro) {
		erroDoApagar.textContent = ERRO_DE_ARMAZENAMENTO;			// Avisa na janelinha
		erroDoApagar.hidden = false;								// Mostra o aviso
		return;														// Nada foi apagado
	}
	// O conteúdo dos arquivos anexados (no IndexedDB) é apagado depois pela faxina do arquivos.js, na próxima vez que uma anotação ou o backup abrir (como já era no Cadastro)
	pedidoDoApagar = null;											// Este pedido já foi feito
	janelaApagar.close();											// Fecha
	focarTituloNaTroca = true;										// O foco vai para o nome do lugar de cima, na barra (variável do lista.js)
	subirDepoisDeApagar();											// Sobe um nível, sem deixar o lugar apagado no caminho de volta (função do navegacao.js)
});

// Botão "Cancelar": fecha sem apagar nada
botaoCancelarApagar.addEventListener("click", function () {		// Evento de clique
	janelaApagar.close();											// Fecha
});

// Janelinha fechada de qualquer jeito: esquece o pedido
janelaApagar.addEventListener("close", function () {				// Evento de fechar
	pedidoDoApagar = null;											// Nada a apagar
});

/* ---------- Anotação nova ---------- */
// Função que cria uma anotação no sistema mostrado e abre a página dela com o nome selecionado, para o usuário só digitar por cima
function criarAnotacaoAqui() {
	encerrarTransicao();											// Termina um zoom em andamento (função do navegacao.js)
	if (cenaAtual !== "sistema" || !sistemaMostrado) return;		// Só há onde criar dentro de um sistema
	let planeta = null;												// Anotação criada
	// O localStorage pode recusar a gravação (por exemplo, se estiver cheio)
	try {
		planeta = criarPlaneta(sistemaMostrado.id, NOME_NOVA_ANOTACAO, "");	// Cria a anotação (função do dados.js)
	} catch (erro) {
		window.alert(ERRO_DE_ARMAZENAMENTO);						// Avisa (é raro; não há outra janelinha aberta para mostrar a mensagem)
		return;														// Nada foi criado
	}
	// O sistema sumiu em outra aba: mostra como os dados estão de verdade
	if (!planeta) {
		atualizarDepoisDeMudar();									// Função do navegacao.js
		return;
	}
	location.href = "anotacao.html?planeta=" + encodeURIComponent(planeta.id) + "&novo=1";	// Abre a anotação; "novo=1" leva o cursor ao nome (anotacao.js)
}

/* ---------- Desfazer ---------- */
// O que fazer depois de desfazer e depois de fechar o aviso (função do desfazer.js)
ligarDesfazer({
	// A anotação voltou para o sistema mostrado
	desfeito: function (pacote) {
		atualizarDepoisDeMudar();									// A lista e o mapa mostram de novo (função do navegacao.js)
		focarAnotacaoNaLista(pacote.id);							// O foco vai para ela (função do lista.js)
	},
	// O aviso foi fechado no "×"
	fechado: function () {
		if (mapaVisivel()) reposicionarCartoes();					// O mapa volta ao tamanho inteiro: os cartões medem de novo (função do navegacao.js)
		tituloParaFoco.focus({ preventScroll: true });				// O botão tocado sumiu: o foco vai para o nome do lugar, na barra
	}
});

/* ---------- Toques ---------- */
// Botões de criar da lista, das listas vazias e dos avisos do mapa: todos têm data-acao (um único ouvinte para a página inteira)
document.addEventListener("click", function (evento) {				// Evento de clique em qualquer lugar
	const botao = evento.target.closest("button[data-acao]");		// Botão de ação tocado (ou null)
	if (!botao) return;												// Outro lugar: ignora
	const acao = botao.dataset.acao;								// O que fazer
	if (acao === "nova-galaxia") abrirJanelaDoNome("nova-galaxia", null, "");	// Nome da galáxia nova
	if (acao === "novo-sistema" && galaxiaMostrada) abrirJanelaDoNome("novo-sistema", galaxiaMostrada.id, "");	// Nome do sistema novo, na galáxia mostrada
	if (acao === "nova-anotacao") criarAnotacaoAqui();				// Cria e abre a anotação
});

// Menu ⋮ › "Renomear galáxia" ou "Renomear sistema": abre a janelinha do nome com o nome de agora
menuRenomear.addEventListener("click", function () {				// Evento de clique (menuRenomear vem do navegacao.js)
	encerrarTransicao();											// O lugar mostrado fica certo
	if (cenaAtual === "galaxia" && galaxiaMostrada) abrirJanelaDoNome("renomear-galaxia", galaxiaMostrada.id, galaxiaMostrada.nome);	// Galáxia
	if (cenaAtual === "sistema" && sistemaMostrado) abrirJanelaDoNome("renomear-sistema", sistemaMostrado.id, sistemaMostrado.nome);	// Sistema
});

// Menu ⋮ › "Apagar galáxia…" ou "Apagar sistema…": pergunta antes
menuApagar.addEventListener("click", function () {					// Evento de clique (menuApagar vem do navegacao.js)
	encerrarTransicao();											// O lugar mostrado fica certo
	if (cenaAtual === "galaxia" || cenaAtual === "sistema") pedirApagarLugar(cenaAtual);	// Pergunta sobre o lugar mostrado
});
