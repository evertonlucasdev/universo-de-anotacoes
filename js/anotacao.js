/* Página da anotação: mostra e edita o nome e o texto de um planeta (a anotação principal) ou de uma nota dele, com salvamento automático (usa dados.js); o texto é escrito em Markdown e pode ser lido formatado (usa markdown.js); as pastas e notas (painel no celular, barra lateral nas telas largas) são do arvore.js */

/* ---------- Elementos e constantes ---------- */
const cartaoAnotacao = document.querySelector("#anotacao");			// Área da anotação aberta (nome, datas, ferramentas e texto)
const cartaoNaoEncontrada = document.querySelector("#nao-encontrada");	// Cartão de aviso para anotação que não existe
const campoNome = document.querySelector("#nome");					// <textarea> com o nome da anotação (editável)
const campoDatas = document.querySelector("#datas");				// <p> com as datas de criação e de edição
const campoEstado = document.querySelector("#estado");				// <p> com o aviso de salvamento ("Salvo", "Salvando…"...)
const campoTexto = document.querySelector("#texto");				// <textarea> com o texto da anotação (editável)
const botaoVoltar = document.querySelector("#voltar");				// Seta da barra do topo: volta ao sistema (ou, numa nota, à anotação principal)
const tituloDaBarra = document.querySelector("#barra-titulo");		// Nome do lugar para onde a seta leva
const subtituloDaBarra = document.querySelector("#barra-subtitulo");	// Nome do nível de cima, embaixo do título da barra
const dialogoApagar = document.querySelector("#confirmar-apagar");	// Janelinha de confirmação (<dialog>), só para quando não dá para guardar a cópia do "Desfazer"
const dialogoNome = document.querySelector("#dialogo-nome");		// Lugar do nome da anotação dentro da janelinha
const botaoCancelarApagar = document.querySelector("#cancelar-apagar");	// Botão "Cancelar" da janelinha
const botaoConfirmarApagar = document.querySelector("#confirmar-apagar-botao");	// Botão "Apagar" da janelinha
const botaoEditar = document.querySelector("#botao-editar");			// Botão da barra: "Editar" abre o texto para escrever; "Concluir" volta à anotação formatada
const rotuloEditar = document.querySelector("#rotulo-editar");			// Texto do botão acima ("Editar" ou "Concluir")
const botaoMenu = document.querySelector("#botao-menu");				// Botão de três pontos que abre o menu de opções
const menuOpcoes = document.querySelector("#menu-opcoes");				// Menu de opções (janelinha <dialog>)
const menuRenomear = document.querySelector("#menu-renomear");			// Item "Renomear" do menu
const menuDetalhes = document.querySelector("#menu-detalhes");			// Item "Detalhes" do menu
const menuApagar = document.querySelector("#menu-apagar");				// Item "Apagar anotação" (ou "Apagar nota") do menu
const janelaDetalhes = document.querySelector("#janela-detalhes");		// Janelinha com as datas completas, o lugar e o conteúdo
const listaDeDetalhes = document.querySelector("#detalhes-lista");		// Lista (<dl>) dentro da janelinha de detalhes
const botaoFecharDetalhes = document.querySelector("#fechar-detalhes");	// Botão "Fechar" da janelinha de detalhes
const campoLeitura = document.querySelector("#leitura");				// <div> com a anotação formatada (Markdown)
const tituloDoApagar = document.querySelector("#dialogo-titulo");		// Pergunta da janelinha de apagar
const restoDoApagar = document.querySelector("#dialogo-resto");			// Resto da frase da janelinha (o nome vem antes dele)
const botaoAnexar = document.querySelector("#anexar");					// Botão "Anexar" (imagens e PDFs; a referência vai para o texto)
const TITULO_DO_SITE = "Universo de Anotações";						// Final do título da aba do navegador
const PAGINA_DO_UNIVERSO = "index.html";							// Endereço do Universo (a página principal)
const ATRASO_SALVAR = 600;											// Milissegundos de pausa na digitação antes de salvar sozinho
const AVISO_NOME_VAZIO = "Nome vazio: continua valendo o nome anterior";	// Aviso quando o nome é apagado e o campo fica vazio

/* ---------- Estado ---------- */
let destinoVoltar = PAGINA_DO_UNIVERSO;								// Para onde a seta da barra (na anotação principal) e a tecla Esc levam: o sistema da anotação, quando ele existe
let anotacaoId = null;													// Id do que está aberto: o planeta ou uma nota dele (null quando não há nada para mostrar)
let nomeSalvo = "";													// Nome que está salvo no localStorage agora
let textoSalvo = "";												// Texto que está salvo no localStorage agora
let temporizadorSalvar = null;										// Temporizador do salvamento automático (null quando não há nenhum esperando)
let modoAtual = "editar";												// Modo do texto: "ler" (anotação formatada) ou "editar" (campo de texto)
let planetaAbertoId = null;												// Id do planeta cuja página está aberta (a anotação principal; null se ele não existe)
let tipoAtual = "planeta";												// O que está aberto: "planeta" (a anotação principal) ou "nota" (uma nota dentro do planeta)
let alvoDoApagar = null;												// O que a janelinha vai apagar se o usuário confirmar: { tipo, id } (null quando ela está fechada)

/* ---------- Consultas ---------- */
// Função que acha a anotação com o id recebido e o lugar onde ela mora; devolve null se a anotação não existir
function buscarAnotacao(id) {
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	const planeta = dados.planetas.find(function (p) { return p.id === id; });	// A anotação (o "planeta")
	if (!planeta) return null;											// Não existe: nada a mostrar
	const sistema = dados.sistemas.find(function (s) { return s.id === planeta.sistemaId; }) || null;	// O sistema da anotação (ou null se ele sumiu)
	const galaxia = sistema ? (dados.galaxias.find(function (g) { return g.id === sistema.galaxiaId; }) || null) : null;	// A galáxia do sistema (ou null)
	return { planeta: planeta, sistema: sistema, galaxia: galaxia };	// Devolve a anotação e o lugar dela
}

// Função que acha uma nota do planeta aberto; devolve null se ela não existir ou for de outro planeta
function buscarNota(id) {
	const nota = carregar().notas.find(function (n) { return n.id === id; });	// A nota (função do dados.js)
	return nota && nota.planetaId === planetaAbertoId ? nota : null;	// Só vale se for deste planeta
}

// Função que devolve como o item aberto (o planeta ou a nota) está salvo agora; null se ele não existir mais
function buscarItemAberto() {
	if (anotacaoId === null) return null;								// Nada aberto
	if (tipoAtual === "nota") return buscarNota(anotacaoId);			// Uma nota está aberta: procura ela
	const info = buscarAnotacao(anotacaoId);							// O planeta está aberto: procura ele
	return info ? info.planeta : null;									// O planeta (ou null)
}

// Função que escreve o que há dentro de um planeta ou de uma pasta ("3 notas, 2 pastas e 1 arquivo"); devolve texto vazio se não há nada
function descreverConteudo(conteudo) {
	const partes = [];													// Pedaços da frase
	if (conteudo.notas > 0) partes.push(conteudo.notas + (conteudo.notas === 1 ? " nota" : " notas"));	// Quantas notas
	if (conteudo.pastas > 0) partes.push(conteudo.pastas + (conteudo.pastas === 1 ? " pasta" : " pastas"));	// Quantas pastas
	if (conteudo.arquivos > 0) partes.push(conteudo.arquivos + (conteudo.arquivos === 1 ? " arquivo" : " arquivos"));	// Quantos arquivos
	if (partes.length <= 1) return partes.join("");						// Nenhum ou um pedaço: não precisa de "e"
	return partes.slice(0, -1).join(", ") + " e " + partes[partes.length - 1];	// "a, b e c"
}

// Função que monta o endereço do Universo, da galáxia ou do sistema (o mesmo formato que o navegacao.js lê)
function enderecoDoMapa(galaxiaId, sistemaId) {
	if (!galaxiaId) return PAGINA_DO_UNIVERSO;							// Sem galáxia: o Universo
	let endereco = PAGINA_DO_UNIVERSO + "?galaxia=" + encodeURIComponent(galaxiaId);	// Galáxia
	if (sistemaId) endereco += "&sistema=" + encodeURIComponent(sistemaId);	// Sistema (só faz sentido junto com a galáxia)
	return endereco;													// Endereço pronto
}

// Função que transforma uma data ISO numa data de verdade; devolve null se ela não existir ou for inválida
function lerData(iso) {
	if (!iso) return null;												// Sem data
	const data = new Date(iso);											// Converte o texto numa data
	return Number.isNaN(data.getTime()) ? null : data;					// Data (ou null se for inválida)
}

// Função que escreve uma data de um jeito curto, pensando em quem lê agora: "hoje às 09:30", "ontem às 18:02", "12 de março às 10:15" ou, de outro ano, "12 de março de 2025"; devolve null se a data não existir
function formatarQuando(iso) {
	const data = lerData(iso);											// A data (ou null)
	if (!data) return null;												// Sem data
	const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });	// "09:30"
	const hoje = new Date();											// Agora
	const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);	// Começo de ontem
	if (data.toDateString() === hoje.toDateString()) return "hoje às " + hora;	// Hoje
	if (data.toDateString() === ontem.toDateString()) return "ontem às " + hora;	// Ontem
	if (data.getFullYear() === hoje.getFullYear()) return data.toLocaleDateString("pt-BR", { day: "numeric", month: "long" }) + " às " + hora;	// Este ano: dia e mês
	return data.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });	// Outro ano: dia, mês e ano
}

// Função que escreve uma data ISO por extenso ("13 de dezembro de 2026 às 01:46"); devolve null se a data não existir ou for inválida
function formatarData(iso) {
	if (!iso) return null;												// Sem data
	const data = new Date(iso);											// Converte o texto numa data
	if (Number.isNaN(data.getTime())) return null;						// Data inválida
	return data.toLocaleString("pt-BR", { dateStyle: "long", timeStyle: "short" });	// Texto em português do Brasil
}

/* ---------- Desenho ---------- */
// Função que acerta a barra do topo: a seta leva ao sistema (o título é o nome dele, com a galáxia embaixo); numa nota, leva à anotação principal (o título é o nome dela, com o sistema embaixo)
function montarBarra(info, nota) {
	let titulo = "Universo";											// Sem sistema nem galáxia: a seta leva ao Universo
	let subtitulo = "";													// Nível de cima (vazio: some)
	let destino = destinoVoltar;										// Endereço real da seta (vale também para abrir em outra aba)
	if (info && nota) {													// Numa nota: volta à anotação principal
		titulo = info.planeta.nome;										// Nome da anotação principal
		subtitulo = info.sistema ? info.sistema.nome : "";				// O sistema dela, embaixo
		destino = "anotacao.html?planeta=" + encodeURIComponent(info.planeta.id);	// Endereço da anotação principal
	} else if (info && info.sistema && info.galaxia) {					// Na anotação principal: volta ao sistema
		titulo = info.sistema.nome;										// Nome do sistema
		subtitulo = info.galaxia.nome;									// A galáxia dele, embaixo
	} else if (info && info.galaxia) {									// O sistema sumiu: volta à galáxia
		titulo = info.galaxia.nome;										// Nome da galáxia
	}
	tituloDaBarra.textContent = titulo;									// Título (textContent: texto seguro)
	subtituloDaBarra.textContent = subtitulo;							// Subtítulo (textContent: texto seguro)
	subtituloDaBarra.hidden = subtitulo === "";							// Sem nível de cima: some
	botaoVoltar.setAttribute("href", destino);							// Destino da seta
	botaoVoltar.setAttribute("aria-label", "Voltar para " + titulo);	// Nome da seta para os leitores de tela
}

// Função que escreve, embaixo do nome, quando o item foi editado pela última vez ("Editada hoje às 09:30") ou, se nunca foi, quando foi criado; as datas completas ficam em "Detalhes", no menu
function escreverDatas(item) {
	const editado = item.atualizadoEm && item.atualizadoEm !== item.criadoEm;	// Já foi editado depois de criado?
	const quando = formatarQuando(editado ? item.atualizadoEm : item.criadoEm);	// A data, do jeito curto (ou null)
	campoDatas.textContent = quando ? (editado ? "Editada " : "Criada ") + quando : "";	// "Editada hoje às 09:30" ("nota" e "anotação" são palavras femininas: serve para as duas; textContent: texto seguro)
	campoDatas.hidden = !quando;										// Sem data válida: some
}

// Função que escreve o aviso de salvamento; "aviso" true deixa o aviso destacado (algo deu errado)
function mostrarEstado(texto, aviso) {
	campoEstado.textContent = texto;									// Texto do aviso
	campoEstado.classList.toggle("aviso", Boolean(aviso));				// O CSS destaca os avisos de problema
	if (aviso) avisarNasPastas(texto, true);							// Problema com o painel das pastas aberto: aparece também nele (função do arvore.js; o "Salvo" de rotina não precisa)
}

// Função que faz um campo de texto crescer até caber todo o conteúdo (assim a página rola em vez do campo)
function ajustarAltura(campo) {
	if (campo.hidden) return;											// Campo escondido não tem altura para medir (ele é ajustado quando voltar a aparecer)
	const rolagem = document.scrollingElement.scrollTop;				// Guarda onde a página estava rolada (encolher o campo por um instante faria a página pular)
	campo.style.height = "auto";										// Deixa o campo voltar ao tamanho natural para medir o conteúdo
	campo.style.height = campo.scrollHeight + "px";						// Altura do conteúdo inteiro
	document.scrollingElement.scrollTop = rolagem;						// Devolve a rolagem de antes
}

// Função que troca o nome nos lugares da página que o mostram (título da aba e título da página para os leitores de tela)
function mostrarNomeNaPagina(nome) {
	document.title = nome + " — " + TITULO_DO_SITE;						// Título da aba
	campoNome.closest("h1").setAttribute("aria-label", nome);			// O <h1> só tem o campo dentro dele; o nome vai aqui para os leitores de tela lerem o título da página
}

// Função que troca os textos da página conforme o que está aberto: a anotação principal ou uma nota
function ajustarTextosDoCartao(tipo) {
	const nota = tipo === "nota";										// É uma nota?
	campoNome.placeholder = nota ? "Nome da nota" : "Nome da anotação";	// Dica do campo do nome
	campoNome.setAttribute("aria-label", nota ? "Nome da nota" : "Nome da anotação");	// Nome do campo para os leitores de tela
	campoTexto.placeholder = nota ? "Escreva sua nota aqui…" : "Escreva sua anotação aqui…";	// Dica do campo do texto
	campoTexto.setAttribute("aria-label", nota ? "Texto da nota" : "Texto da anotação");	// Nome do campo para os leitores de tela
	menuApagar.textContent = nota ? "Apagar nota" : "Apagar anotação";	// Texto do item de apagar do menu (sem reticências: ele não pergunta antes, dá para desfazer)
}

// Função que põe na barra de endereço o planeta e a nota abertos (sem criar uma entrada no histórico): assim recarregar a página, ou copiar o endereço, mantém a nota aberta
function atualizarEndereco(tipo, id) {
	const endereco = location.pathname + "?planeta=" + encodeURIComponent(planetaAbertoId) + (tipo === "nota" ? "&nota=" + encodeURIComponent(id) : "");	// Endereço da página, com a nota se houver
	if (location.pathname + location.search === endereco) return;		// Já é este: nada a fazer
	// Alguns contextos não deixam mexer no endereço
	try {
		history.replaceState(history.state, "", endereco);				// Troca o endereço sem recarregar
	} catch (erro) {
		// Nada a fazer: a página funciona do mesmo jeito, só não guarda a nota no endereço
	}
}

// Função que abre na página o planeta (a anotação principal) ou uma nota dele; "opcoes" (opcional): novo true leva o cursor ao nome, já selecionado (nota recém-criada), renomear true faz o mesmo (pedido de renomear), inicial true é a abertura da página
function abrirItem(tipo, id, opcoes) {
	const config = opcoes || {};										// Opções (vazias se não vieram)
	if (anotacaoId !== null) salvarAgora();								// Salva o que estiver pendente do item que estava aberto
	if (anotacaoId !== null && anotacaoId !== id) esquecerApagado();	// A pessoa abriu outro item: o aviso "Desfazer" some (função do desfazer.js); quando o item aberto é que foi apagado, anotacaoId é null e o aviso fica
	const info = planetaAbertoId ? buscarAnotacao(planetaAbertoId) : null;	// O planeta e o lugar dele
	// O planeta sumiu (apagado em outra aba): recarrega para mostrar o aviso de "não encontrada"
	if (!info) {
		anotacaoId = null;												// Desliga o salvamento (não há mais o que salvar)
		location.reload();												// Recarrega a página
		return;															// Nada mais a fazer
	}
	const nota = tipo === "nota" ? buscarNota(id) : null;				// A nota pedida (ou null)
	const item = nota || info.planeta;									// O que vai para a página (se a nota não existir mais, abre a anotação principal)
	tipoAtual = nota ? "nota" : "planeta";								// O que está aberto agora
	anotacaoId = item.id;												// Guarda qual item está aberto
	nomeSalvo = item.nome;												// Nome que está salvo
	textoSalvo = item.texto || "";										// Texto que está salvo (vazio se não houver)
	campoNome.value = nomeSalvo;										// Nome no campo
	campoTexto.value = textoSalvo;										// Texto no campo
	escreverDatas(item);												// Quando foi editado
	mostrarEstado("");													// Sem aviso do item anterior
	ajustarTextosDoCartao(tipoAtual);									// Dicas e item de apagar do menu conforme o item
	definirModo(textoSalvo.trim() === "" ? "editar" : "ler", false);	// Item com texto abre para ler (formatado); item vazio abre para escrever
	cartaoAnotacao.hidden = false;										// Anotação visível (só visível dá para medir a altura dos campos)
	ajustarAltura(campoNome);											// Campo do nome do tamanho do nome
	ajustarAltura(campoTexto);											// Campo do texto do tamanho do texto
	montarBarra(info, nota);											// Barra do topo: para onde a seta leva
	mostrarNomeNaPagina(item.nome);										// Título da aba e nome do título da página para os leitores de tela
	atualizarEndereco(tipoAtual, item.id);								// Endereço com a nota aberta
	selecionarNaArvore(tipoAtual, item.id);								// As pastas e notas marcam o item aberto (função do arvore.js)
	if (!config.inicial) window.scrollTo(0, 0);							// Outro item aberto: começa do alto da página
	// Nota recém-criada (ou pedido de renomear): o cursor vai para o nome, já selecionado, para o usuário só digitar por cima
	if (config.novo || config.renomear) {
		campoNome.focus({ preventScroll: true });						// Foco no nome
		campoNome.select();												// Seleciona o nome inteiro
	}
}

// Função que monta a página a partir da URL: ?planeta= diz o planeta e ?nota= (opcional) diz a nota aberta dentro dele
function mostrarAnotacao() {
	const parametros = new URLSearchParams(location.search);			// Parâmetros do endereço
	const id = parametros.get("planeta");								// Id do planeta, vindo de ?planeta=
	const info = id ? buscarAnotacao(id) : null;						// O planeta e o lugar dele (ou null)

	// Planeta que não existe: mostra o aviso
	if (!info) {
		montarBarra(null, null);										// A seta leva ao Universo
		cartaoNaoEncontrada.hidden = false;								// Aviso visível
		document.title = "Anotação não encontrada — " + TITULO_DO_SITE;	// Título da aba
		destinoVoltar = PAGINA_DO_UNIVERSO;								// Esc leva ao Universo
		return;															// Nada mais a fazer
	}

	// Planeta encontrado: guarda qual é, acerta para onde a seta volta e mostra os botões da barra
	planetaAbertoId = info.planeta.id;									// Guarda qual planeta está aberto
	lembrarRecente(planetaAbertoId);									// Entra no topo das Recentes da tela inicial (função do dados.js)
	destinoVoltar = info.sistema && info.galaxia ? enderecoDoMapa(info.galaxia.id, info.sistema.id) : (info.galaxia ? enderecoDoMapa(info.galaxia.id, null) : PAGINA_DO_UNIVERSO);	// Volta ao sistema (ou à galáxia / ao Universo, se o sistema sumiu)
	botaoEditar.hidden = false;											// Mostra "Editar" / "Concluir"
	botaoMenu.hidden = false;											// Mostra o menu de opções

	// Liga as pastas e notas e os anexos, e abre a nota pedida na URL (ou, sem ela, a anotação principal)
	iniciarArvore(planetaAbertoId, { abrir: abrirItem, apagar: pedirApagar, avisar: function (texto) { mostrarEstado(texto, true); }, inserirAnexo: inserirAnexoNoTexto });	// Monta as pastas e notas (função do arvore.js), que chamam estas funções
	ligarDesfazer({ desfeito: mostrarDevolvido, fechado: focarNoPlanetaDaArvore });	// O que fazer depois de desfazer e depois de fechar o aviso (função do desfazer.js)
	acertarDesfazer(telaDaAnotacao());									// Página recarregada com o aviso à mostra: ele volta; aviso de outra tela: some
	iniciarAnexos(planetaAbertoId, { campoTexto: campoTexto, leitura: campoLeitura, cartao: cartaoAnotacao, pedidoParaOTexto: pedidoParaOTexto, aoAnexar: aoAnexarArquivos, avisar: avisarDosAnexos });	// Liga os anexos (função do anexos.js), que chamam estas funções
	const idDaNota = parametros.get("nota");							// Id da nota, vindo de ?nota= (ou null)
	const nota = idDaNota ? buscarNota(idDaNota) : null;				// A nota (ou null se não houver ou não existir mais)
	const recemCriada = !nota && parametros.get("novo") === "1";		// Anotação que acabou de ser criada na lista ("+ Nova anotação", no edicao.js)
	abrirItem(nota ? "nota" : "planeta", nota ? nota.id : info.planeta.id, { inicial: true, novo: recemCriada });	// Abre a nota ou a anotação principal (a recém-criada já com o nome selecionado; o endereço perde o "novo=1", então recarregar não seleciona de novo)
}

/* ---------- Salvamento ---------- */
// Função que salva agora o que está nos campos (se algo mudou); é chamada pelo temporizador, ao sair de um campo e ao sair da página
function salvarAgora() {
	clearTimeout(temporizadorSalvar);									// Cancela o temporizador que estiver esperando (vamos salvar agora mesmo)
	temporizadorSalvar = null;											// Anota que não há mais temporizador
	if (anotacaoId === null) return;									// Nenhuma anotação aberta: nada a salvar

	const nomeDigitado = campoNome.value.trim();						// Nome do campo, sem espaços nas pontas
	const nomeVazio = nomeDigitado === "";								// O nome foi apagado?
	const nomeFinal = nomeVazio ? nomeSalvo : nomeDigitado;				// Nome vazio não vale: fica o nome que já estava salvo
	const texto = campoTexto.value;										// Texto do campo

	// Nada mudou em relação ao que está salvo: só acerta o aviso
	if (nomeFinal === nomeSalvo && texto === textoSalvo) {
		if (nomeVazio) mostrarEstado(AVISO_NOME_VAZIO, true);			// Nome apagado: avisa que o nome anterior continua valendo
		else if (campoEstado.textContent === "Salvando…") mostrarEstado("Salvo");	// Digitou e desfez: não há mais nada pendente
		return;															// Nada a salvar
	}

	let atualizada = null;												// Anotação devolvida pelo dados.js depois de salvar
	// O localStorage pode recusar o salvamento (por exemplo, se estiver cheio)
	try {
		atualizada = tipoAtual === "nota" ? atualizarNota(anotacaoId, nomeFinal, texto) : atualizarPlaneta(anotacaoId, nomeFinal, texto);	// Salva o nome e o texto da nota ou da anotação (funções do dados.js)
	} catch (erro) {
		mostrarEstado("Não foi possível salvar (armazenamento cheio?)", true);	// Avisa o problema; o que foi digitado continua na tela
		return;															// Tenta de novo na próxima alteração
	}
	// O item não existe mais (foi apagado em outra aba)
	if (!atualizada) {
		mostrarEstado(tipoAtual === "nota" ? "Esta nota foi apagada em outra aba; as alterações não foram salvas" : "Esta anotação foi apagada em outra aba; as alterações não foram salvas", true);	// Avisa o problema
		return;															// Nada foi salvo
	}

	const nomeMudou = atualizada.nome !== nomeSalvo;					// O nome salvo mudou?
	nomeSalvo = atualizada.nome;										// Agora este é o nome salvo
	textoSalvo = atualizada.texto;										// Agora este é o texto salvo
	escreverDatas(atualizada);											// A data de edição mudou
	mostrarNomeNaPagina(atualizada.nome);								// Título da aba com o nome novo
	if (nomeMudou) atualizarArvore();									// O nome mudou: as pastas e notas mostram o nome novo (e podem reordenar; função do arvore.js)
	if (nomeVazio) mostrarEstado(AVISO_NOME_VAZIO, true);				// Texto salvo, mas o nome apagado não vale
	else mostrarEstado("Salvo");										// Tudo certo
}

// Função que agenda o salvamento para depois de uma pausa na digitação (cada tecla reinicia a espera)
function agendarSalvamento() {
	mostrarEstado("Salvando…");											// Avisa que há algo ainda não salvo
	clearTimeout(temporizadorSalvar);									// Reinicia a espera
	temporizadorSalvar = setTimeout(salvarAgora, ATRASO_SALVAR);		// Salva depois da pausa
}

/* ---------- Ler e editar ---------- */
// Função que monta a anotação formatada (Markdown) dentro da área de leitura
function mostrarLeitura() {
	campoLeitura.replaceChildren();										// Esvazia a leitura
	// Anotação vazia: mostra uma dica em vez de uma área em branco
	if (campoTexto.value.trim() === "") {
		const vazio = document.createElement("p");						// Parágrafo da dica
		vazio.className = "vazio";										// O CSS deixa a dica apagada
		vazio.textContent = (tipoAtual === "nota" ? "Nota vazia." : "Anotação vazia.") + " Toque aqui ou use Editar, no alto, para escrever.";	// Texto da dica (tocar na leitura abre a edição)
		campoLeitura.appendChild(vazio);								// Coloca a dica
		return;															// Nada mais a fazer
	}
	// O interpretador não deveria falhar, mas, se falhar, o texto continua legível
	try {
		campoLeitura.appendChild(montarMarkdown(campoTexto.value));		// Texto formatado (função do markdown.js)
		prepararAnexosNaLeitura(campoLeitura);							// Imagens e cartões dos arquivos anexados no lugar das marcas (função do anexos.js)
	} catch (erro) {
		const simples = document.createElement("p");					// Parágrafo com o texto sem formatação
		simples.textContent = campoTexto.value;							// Texto puro (textContent: texto seguro)
		campoLeitura.replaceChildren(simples);							// Mostra o texto como está
	}
}

// Função que troca entre ler (anotação formatada) e editar (campo de texto) e acerta o botão da barra ("Editar" na leitura, "Concluir" na edição); "salvar" false é só para a abertura da página, quando não há nada a salvar
function definirModo(modo, salvar) {
	if (modo === "ler") {												// Indo para a leitura
		if (salvar !== false) salvarAgora();							// Salva o que estiver pendente antes de formatar
		mostrarLeitura();												// Monta o texto formatado
		campoTexto.hidden = true;										// Esconde o campo
		campoLeitura.hidden = false;									// Mostra a leitura
	} else {															// Indo para a edição
		campoLeitura.hidden = true;										// Esconde a leitura
		campoTexto.hidden = false;										// Mostra o campo
		ajustarAltura(campoTexto);										// Campo do tamanho do texto (só dá para medir com o campo à mostra)
	}
	modoAtual = modo;													// Guarda o modo
	campoNome.enterKeyHint = modo === "editar" ? "next" : "done";		// O Enter do teclado do celular mostra "Próximo" (vai para o texto) ou "Concluir"
	botaoEditar.dataset.modo = modo;									// O CSS mostra o lápis ou o "certo" (telas estreitíssimas) e destaca o "Concluir"
	rotuloEditar.textContent = modo === "ler" ? "Editar" : "Concluir";	// Texto do botão
}

// Função que devolve a posição (em letras) onde a linha de número "linha" começa no texto
function posicaoDaLinha(texto, linha) {
	const linhas = texto.split("\n");									// Linhas do texto
	let posicao = 0;													// Letras antes da linha pedida
	for (let i = 0; i < linha && i < linhas.length; i++) posicao += linhas[i].length + 1;	// Soma o tamanho das linhas de antes (mais a quebra de cada uma)
	return Math.min(posicao, texto.length);								// Nunca passa do fim do texto
}

// Função que mede a que altura (a partir do topo do campo) fica a linha onde está a posição pedida, já considerando as quebras de linha automáticas
function alturaAteAPosicao(campo, posicao) {
	const estilo = getComputedStyle(campo);								// Estilo do campo (o espelho precisa ser igual)
	const espelho = document.createElement("div");						// Cópia invisível do campo, só para medir
	espelho.style.cssText = "position:absolute;visibility:hidden;left:-9999px;top:0;white-space:pre-wrap;overflow-wrap:anywhere;";	// Fora da tela e com a mesma quebra de linha do campo
	["boxSizing", "width", "paddingTop", "paddingBottom", "paddingLeft", "paddingRight", "borderTopWidth", "borderLeftWidth", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "tabSize"].forEach(function (propriedade) {	// Para cada propriedade que muda o tamanho do texto
		espelho.style[propriedade] = estilo[propriedade];				// Copia do campo
	});
	espelho.textContent = campo.value.slice(0, posicao);				// O texto até a posição
	const marca = document.createElement("span");						// Marca no ponto onde está a posição
	marca.textContent = "|";											// Uma letra qualquer, só para a marca ter altura
	espelho.appendChild(marca);											// Coloca a marca depois do texto
	document.body.appendChild(espelho);									// Põe o espelho na página para o navegador calcular
	const altura = marca.offsetTop;										// Altura da marca dentro do espelho
	espelho.remove();													// Tira o espelho
	return altura;														// Altura da linha
}

// Função que abre a edição com o cursor na posição pedida; "yDaTela" é onde, na janela, a linha do cursor deve ficar (null: só garante que o cursor apareça)
function abrirEdicao(posicao, yDaTela) {
	definirModo("editar");												// Mostra o campo
	campoTexto.focus({ preventScroll: true });							// Foco no campo, sem o navegador rolar a página por conta própria
	campoTexto.setSelectionRange(posicao, posicao);						// Cursor na posição
	const yDoCursor = campoTexto.getBoundingClientRect().top + window.scrollY + alturaAteAPosicao(campoTexto, posicao);	// Altura do cursor na página inteira
	if (yDaTela !== null) {												// Pediram um lugar na janela (clique no texto): a linha fica onde estava o dedo ou o mouse
		window.scrollTo(0, Math.max(0, yDoCursor - yDaTela));			// Rola para a linha ficar nesse lugar
	} else {															// Sem lugar pedido
		const naTela = yDoCursor - window.scrollY;						// Onde o cursor está na janela
		if (naTela < 80 || naTela > window.innerHeight - faixaDoDesfazer - 80) window.scrollTo(0, Math.max(0, yDoCursor - window.innerHeight * 0.6));	// Fora da janela: rola até ele aparecer
	}
}

// Função que marca ou desmarca a tarefa da linha pedida no texto (troca o "[ ]" por "[x]" ou o contrário); devolve false se a linha não for de tarefa
function alternarTarefa(linha, feita) {
	const linhas = campoTexto.value.split("\n");						// Linhas do texto
	const achado = /^((?:[ \t]*>)*[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)[ xX](\].*)$/.exec(linhas[linha] === undefined ? "" : linhas[linha]);	// Linha de tarefa (pode estar dentro de citação)
	if (!achado) return false;											// Não é tarefa: nada a fazer
	linhas[linha] = achado[1] + (feita ? "x" : " ") + achado[2];		// Troca só a letra de dentro dos colchetes
	campoTexto.value = linhas.join("\n");								// Devolve o texto ao campo
	agendarSalvamento();												// Salva depois de uma pausa
	return true;														// Deu certo
}

// Botão da barra: "Editar" abre o campo de texto com o cursor no fim do texto; "Concluir" salva e volta a mostrar a anotação formatada (o foco fica no botão, que agora diz "Editar")
botaoEditar.addEventListener("click", function () {						// Evento de clique
	if (modoAtual === "ler") abrirEdicao(campoTexto.value.length, null);	// Lendo: abre a edição, com o cursor no fim
	else definirModo("ler");											// Editando: salva e formata (o teclado do celular fecha junto)
});

// Clique na anotação formatada: caixinha de tarefa marca no texto; link abre normalmente; arquivo anexado abre o visualizador (quem cuida é o anexos.js); qualquer outro lugar abre a edição, com o cursor na linha clicada
campoLeitura.addEventListener("click", function (evento) {				// Evento de clique
	const alvo = evento.target;											// Elemento clicado
	if (alvo.closest("a")) return;										// Link: o navegador abre
	if (alvo.closest(".anexo, .anexo-faltando")) return;				// Arquivo anexado: o anexos.js abre o visualizador
	// Caixinha de tarefa: marca ou desmarca também no texto
	if (alvo.matches('input[type="checkbox"]')) {
		const item = alvo.closest("li");								// Item da tarefa
		if (!item || !alternarTarefa(Number(item.dataset.linha), alvo.checked)) {	// Não foi possível acertar o texto
			evento.preventDefault();									// A caixinha volta ao que estava
			return;														// Nada mais a fazer
		}
		item.classList.toggle("feita", alvo.checked);					// O CSS risca o texto das tarefas feitas
		return;															// Nada mais a fazer
	}
	if (alvo.closest(".tarefa-alvo")) return;							// Área em volta da caixinha: o navegador repassa o toque para ela (e este evento volta, no "if" de cima)
	if (String(window.getSelection()) !== "") return;					// Quem selecionou texto (para copiar) não quer editar
	const bloco = alvo.closest("[data-linha]");							// Bloco clicado (parágrafo, título, item...)
	const posicao = bloco ? posicaoDaLinha(campoTexto.value, Number(bloco.dataset.linha)) : campoTexto.value.length;	// Começo da linha do bloco (ou o fim do texto, se clicou fora de qualquer bloco)
	abrirEdicao(posicao, evento.clientY);								// Abre a edição com a linha onde estava o clique
});

/* ---------- Anexos (imagens e PDFs) ---------- */
// Função que devolve o pedido dos arquivos que vão para o texto aberto: eles entram na pasta da nota aberta (ou direto no planeta) e a referência vai para o texto dela
function pedidoParaOTexto() {
	const nota = tipoAtual === "nota" ? buscarNota(anotacaoId) : null;	// A nota aberta (ou null)
	return { pastaId: nota && nota.pastaId ? nota.pastaId : null, inserir: true, itemId: anotacaoId };	// Pedido
}

// Função que põe no texto as referências recebidas, uma por linha: na edição, onde está o cursor; na leitura, no fim do texto (num parágrafo novo)
function inserirReferencias(referencias) {
	if (anotacaoId === null || referencias.length === 0) return;		// Nada aberto ou nada a pôr
	const texto = campoTexto.value;										// Texto atual
	const editando = modoAtual === "editar";							// Está no modo de edição?
	const inicio = editando ? campoTexto.selectionStart : texto.length;	// Onde começa o trecho trocado (o cursor, ou o fim)
	const fim = editando ? campoTexto.selectionEnd : texto.length;		// Onde termina (texto selecionado é trocado pelas referências)
	const antes = texto.slice(0, inicio);								// Texto antes
	const depois = texto.slice(fim);									// Texto depois
	let bloco = referencias.join("\n");									// Uma referência por linha
	if (editando) {														// Na edição
		if (antes !== "" && !antes.endsWith("\n")) bloco = "\n" + bloco;	// Começa numa linha nova
		if (depois !== "" && !depois.startsWith("\n")) bloco += "\n";	// O texto de depois continua na linha de baixo
	} else if (antes.trim() !== "") {									// Na leitura, com texto antes
		bloco = (antes.endsWith("\n\n") ? "" : (antes.endsWith("\n") ? "\n" : "\n\n")) + bloco;	// Um parágrafo novo no fim
	}
	campoTexto.setRangeText(bloco, inicio, fim, "end");					// Põe as referências (o cursor fica depois delas)
	ajustarAltura(campoTexto);											// Campo do tamanho do texto
	if (!editando) mostrarLeitura();									// Na leitura, as imagens já aparecem
	salvarAgora();														// Salva na hora
}

// Função chamada pelo anexos.js quando os arquivos terminam de ser anexados: mostra os arquivos nas pastas e notas e, se foi pedido, põe as referências no texto
function aoAnexarArquivos(fichas, pedido) {
	if (pedido.pastaId) abrirPastasAteAqui(pedido.pastaId);				// A pasta dos arquivos fica aberta, para eles aparecerem (função do arvore.js)
	atualizarArvore();													// Redesenha as pastas e notas (função do arvore.js)
	if (pedido.inserir && pedido.itemId === anotacaoId) inserirReferencias(fichas.map(textoDaReferencia));	// Referências no texto (só se ainda é o mesmo item aberto; textoDaReferencia é do anexos.js)
}

// Função que põe no texto a referência de um arquivo que já está nas pastas e notas ("Inserir no texto" das ações do arquivo)
function inserirAnexoNoTexto(id) {
	const ficha = carregar().arquivos.find(function (a) { return a.id === id; });	// A ficha do arquivo (função do dados.js)
	if (!ficha) {														// Apagado em outra aba
		atualizarArvore();												// Mostra as pastas e notas como estão de verdade
		return;															// Para aqui
	}
	inserirReferencias([textoDaReferencia(ficha)]);						// Põe a referência
}

// Função que mostra os avisos dos anexos ("Anexando…", "Arquivo anexado", problemas) embaixo do nome e, se o painel das pastas estiver aberto, também nele
function avisarDosAnexos(texto, aviso) {
	mostrarEstado(texto, aviso);										// Embaixo do nome
	avisarNasPastas(texto, aviso);										// No painel (função do arvore.js)
}

// Botão "Anexar": abre o seletor de arquivos; os arquivos entram junto do item aberto e a referência vai para o texto
botaoAnexar.addEventListener("click", function () {						// Evento de clique
	escolherArquivos(pedidoParaOTexto());								// Abre o seletor (função do anexos.js)
});

/* ---------- Eventos dos campos ---------- */
// Digitação no nome: nome é uma linha só (quebras viram espaço), o campo acompanha a altura e o salvamento é agendado
campoNome.addEventListener("input", function () {						// Evento disparado a cada alteração do nome
	if (/[\r\n]/.test(campoNome.value)) campoNome.value = campoNome.value.replace(/\s*[\r\n]+\s*/g, " ");	// Texto colado com quebras de linha: troca por espaço
	ajustarAltura(campoNome);											// Campo do tamanho do nome
	agendarSalvamento();												// Salva depois da pausa
});

// Digitação no texto: o campo acompanha a altura e o salvamento é agendado
campoTexto.addEventListener("input", function () {						// Evento disparado a cada alteração do texto
	ajustarAltura(campoTexto);											// Campo do tamanho do texto
	agendarSalvamento();												// Salva depois da pausa
});

// Enter no nome: em vez de quebrar a linha, passa para o texto (na edição) ou termina de renomear (na leitura, o que também salva e fecha o teclado do celular)
campoNome.addEventListener("keydown", function (evento) {				// Evento de tecla no campo do nome
	if (evento.key !== "Enter" || evento.isComposing) return;			// Outras teclas (e a escolha de letras acentuadas em teclados especiais) seguem normalmente
	evento.preventDefault();											// Impede a quebra de linha
	if (modoAtual === "editar") campoTexto.focus();						// Editando: vai para o texto
	else campoNome.blur();												// Lendo: o texto está formatado (não é um campo); só sai do nome
});

// Ao sair do campo do nome: salva e, se o nome ficou vazio, devolve o nome anterior
campoNome.addEventListener("blur", function () {						// Evento disparado quando o campo perde o foco
	salvarAgora();														// Salva o que estiver pendente
	if (campoNome.value.trim() === "") {								// Nome vazio não vale
		campoNome.value = nomeSalvo;									// Devolve o nome salvo
		ajustarAltura(campoNome);										// Campo do tamanho do nome
		if (campoEstado.textContent === AVISO_NOME_VAZIO) mostrarEstado("Salvo");	// O nome voltou: o aviso não faz mais sentido
	}
});

// Ao sair do campo do texto: salva o que estiver pendente
campoTexto.addEventListener("blur", salvarAgora);						// Evento disparado quando o campo perde o foco

/* ---------- Salvar ao sair ---------- */
// Quando a aba some (troca de aba, minimiza, fecha), salva o que estiver pendente
document.addEventListener("visibilitychange", function () {				// Evento disparado quando a aba aparece ou some
	if (document.visibilityState === "hidden") salvarAgora();			// Aba escondida: salva
});

// Quando a página vai embora (link, botão voltar, fechar), salva o que estiver pendente
window.addEventListener("pagehide", salvarAgora);						// Evento disparado ao sair da página

// Quando a janela muda de tamanho, o texto quebra em outros lugares: acerta a altura dos campos
window.addEventListener("resize", function () {							// Evento disparado quando a janela muda de tamanho
	ajustarAltura(campoNome);											// Campo do nome
	ajustarAltura(campoTexto);											// Campo do texto
});

// Quando a fonte termina de carregar, as quebras de linha podem mudar: acerta a altura dos campos
document.fonts.ready.then(function () {									// Promessa que se cumpre quando as fontes estão prontas
	ajustarAltura(campoNome);											// Campo do nome
	ajustarAltura(campoTexto);											// Campo do texto
});

// Se a página voltou do "cache de ida e volta" do navegador e o que está aberto mudou enquanto isso (por exemplo, em outra aba), recarrega
window.addEventListener("pageshow", function (evento) {					// Evento disparado quando a página é mostrada
	if (!evento.persisted || planetaAbertoId === null) return;			// Só importa para páginas vindas do cache e com algo aberto
	if (anotacaoId === null) {											// A anotação foi apagada nesta página (e pode ter voltado, pelo "Desfazer")
		location.reload();												// Recarrega: do jeito que está, nada do que fosse escrito seria salvo
		return;															// Nada mais a fazer
	}
	acertarDesfazer(telaDaAnotacao());									// O aviso "Desfazer" some se já não vale (a pessoa passou por outra tela)
	const salvo = buscarItemAberto();									// Como o item aberto está salvo agora
	if (!salvo || salvo.nome !== nomeSalvo || (salvo.texto || "") !== textoSalvo) location.reload();	// Diferente do que a tela mostra: recarrega
});

/* ---------- Voltar ---------- */
// Função que diz se a página anterior do histórico é exatamente o destino (então basta voltar no histórico, sem criar uma entrada nova)
function veioDoDestino(destino) {
	if (!document.referrer) return false;								// Sem página anterior conhecida
	try {	// Endereços inválidos não podem quebrar a página
		const origem = new URL(document.referrer);						// Endereço da página de onde viemos
		const alvo = new URL(destino, location.href);					// Endereço do destino
		return origem.origin === alvo.origin && origem.pathname === alvo.pathname && origem.search === alvo.search;	// Mesmo site, mesma página e mesmos parâmetros
	} catch (erro) {
		return false;													// Endereço inválido: não veio do destino
	}
}

// Função que volta ao destino: pelo histórico, se viemos dele, ou abrindo o endereço ("substituir" true troca esta página no histórico em vez de empilhar uma nova)
function voltar(substituir) {
	salvarAgora();														// Garante que nada digitado se perde
	if (veioDoDestino(destinoVoltar) && history.length > 1) {			// Viemos do destino e há para onde voltar
		history.back();													// Volta no histórico (o botão "voltar" do navegador faria o mesmo)
	} else if (substituir) {											// Pediram para não deixar esta página no histórico
		location.replace(destinoVoltar);								// Abre o destino no lugar desta página
	} else {
		location.href = destinoVoltar;									// Abre o destino
	}
}

// Função do voltar da página (a seta da barra e o Esc): numa nota, abre a anotação principal aqui mesmo; na anotação principal, volta ao sistema
function voltarUmNivel() {
	if (tipoAtual === "nota" && planetaAbertoId !== null) abrirItem("planeta", planetaAbertoId);	// Nota: a anotação principal, sem recarregar
	else voltar();														// Anotação principal (ou não encontrada): o sistema
}

// Clique na seta da barra: usa a função acima (com teclas especiais, como Ctrl, deixa o navegador abrir o link do jeito dele)
botaoVoltar.addEventListener("click", function (evento) {				// Evento de clique
	if (evento.button !== 0 || evento.ctrlKey || evento.shiftKey || evento.altKey || evento.metaKey) return;	// Clique especial: ignora
	evento.preventDefault();											// Impede o navegador de abrir o link por conta própria
	voltarUmNivel();													// Volta um nível
});

/* ---------- Menu de opções ---------- */
// Botão ⋯: abre o menu (o navegador cuida do foco, e o Esc e o voltar do Android fecham)
botaoMenu.addEventListener("click", function () {						// Evento de clique
	salvarAgora();														// O menu mostra o que está salvo de verdade
	menuOpcoes.showModal();												// Abre o menu por cima de tudo
	botaoMenu.setAttribute("aria-expanded", "true");					// Avisa os leitores de tela que o menu está aberto
});

// Quando o menu fecha (por qualquer motivo): avisa os leitores de tela
menuOpcoes.addEventListener("close", function () {						// Evento disparado quando o menu fecha
	botaoMenu.setAttribute("aria-expanded", "false");					// Menu fechado
});

// Toque fora dos itens (no fundo escurecido): fecha o menu
menuOpcoes.addEventListener("click", function (evento) {				// Evento de clique no menu
	if (evento.target === menuOpcoes) menuOpcoes.close();				// O alvo é o próprio menu só quando o toque foi no fundo
});

// "Renomear": fecha o menu e leva o cursor ao nome, já selecionado, para digitar por cima
menuRenomear.addEventListener("click", function () {					// Evento de clique
	menuOpcoes.close();													// Fecha o menu (o foco volta ao ⋯)...
	campoNome.focus();													// ...e vai para o nome
	campoNome.select();													// Nome inteiro selecionado
});

// Função que acrescenta uma linha à lista de detalhes: o rótulo (<dt>) e o valor (<dd>)
function acrescentarDetalhe(rotulo, valor) {
	const termo = document.createElement("dt");							// Rótulo
	termo.textContent = rotulo;											// Texto (textContent: texto seguro)
	const descricao = document.createElement("dd");						// Valor
	descricao.textContent = valor;										// Texto (textContent: texto seguro)
	listaDeDetalhes.append(termo, descricao);							// Coloca na lista
}

// "Detalhes": fecha o menu e mostra as datas completas, onde o item fica e o que há dentro dele
menuDetalhes.addEventListener("click", function () {					// Evento de clique
	menuOpcoes.close();													// Fecha o menu
	const item = buscarItemAberto();									// Como o item está salvo agora
	const info = buscarAnotacao(planetaAbertoId);						// O planeta e o lugar dele
	if (!item || !info) {												// Apagado em outra aba
		if (!reabrirSeItemSumiu()) location.reload();					// Abre a anotação principal (ou, se ela também sumiu, recarrega para mostrar o aviso)
		return;															// Para aqui
	}
	listaDeDetalhes.replaceChildren();									// Esvazia a lista
	const nota = tipoAtual === "nota";									// É uma nota?
	const criada = formatarData(item.criadoEm);							// Criação, por extenso
	const editada = formatarData(item.atualizadoEm);					// Última edição, por extenso
	if (criada) acrescentarDetalhe("Criada em", criada);	// Criação
	if (editada && item.atualizadoEm !== item.criadoEm) acrescentarDetalhe("Editada pela última vez em", editada);	// Edição (só se for diferente da criação)
	const lugar = [];													// Partes do lugar, de cima para baixo
	if (info.galaxia) lugar.push(info.galaxia.nome);					// Galáxia
	if (info.sistema) lugar.push(info.sistema.nome);					// Sistema
	if (nota) {															// Numa nota, também a anotação principal e as pastas
		lugar.push(info.planeta.nome);									// Anotação principal
		const dados = carregar();										// Tudo o que está salvo (função do dados.js)
		const pastas = [];												// Pastas da nota, de dentro para fora
		let pasta = item.pastaId ? dados.pastas.find(function (p) { return p.id === item.pastaId; }) : null;	// A pasta da nota (ou null)
		let voltas = 0;													// Contador de segurança (as pastas nunca passam do limite de níveis)
		while (pasta && voltas <= PROFUNDIDADE_MAXIMA_DE_PASTAS) {		// Sobe de pasta em pasta
			pastas.unshift(pasta.nome);									// Põe na frente (a de fora vem primeiro)
			const paiId = pasta.paiId;									// A pasta de cima
			pasta = paiId ? dados.pastas.find(function (p) { return p.id === paiId; }) : null;	// Sobe
			voltas++;													// Conta a volta
		}
		lugar.push.apply(lugar, pastas);								// Junta as pastas
	}
	if (lugar.length > 0) acrescentarDetalhe("Fica em", lugar.join(" › "));	// "UFS › 7° Período"
	if (!nota) acrescentarDetalhe("Dentro dela", descreverConteudo(contarConteudoDoPlaneta(planetaAbertoId)) || "Nenhuma pasta, nota ou arquivo");	// O que há dentro (função do dados.js)
	const palavras = (item.texto || "").trim() === "" ? 0 : item.texto.trim().split(/\s+/).length;	// Quantas palavras tem o texto
	acrescentarDetalhe("Texto", palavras === 0 ? "Vazio" : palavras.toLocaleString("pt-BR") + (palavras === 1 ? " palavra" : " palavras"));	// Tamanho do texto
	janelaDetalhes.showModal();											// Abre a janelinha (o foco vai para "Fechar")
});

// "Fechar" e toque no fundo: fecham a janelinha de detalhes
botaoFecharDetalhes.addEventListener("click", function () {				// Evento de clique
	janelaDetalhes.close();												// Fecha (o foco volta ao ⋯)
});
janelaDetalhes.addEventListener("click", function (evento) {			// Evento de clique na janelinha
	if (evento.target === janelaDetalhes) janelaDetalhes.close();		// Só quando o toque foi no fundo
});

// "Apagar anotação" (ou "Apagar nota"): fecha o menu e apaga o que está aberto (o aviso "Desfazer" traz de volta)
menuApagar.addEventListener("click", function () {						// Evento de clique
	menuOpcoes.close();													// Fecha o menu
	pedirApagar(tipoAtual, anotacaoId);									// Apaga
});

/* ---------- Apagar ---------- */
// Função que confere se o que está aberto na página ainda existe; se foi apagado (por exemplo, em outra aba), abre a anotação principal e devolve true; senão devolve false
function reabrirSeItemSumiu() {
	if (buscarItemAberto() !== null) return false;						// Ainda existe: nada a fazer
	clearTimeout(temporizadorSalvar);									// Cancela qualquer salvamento que estivesse esperando
	temporizadorSalvar = null;											// Anota que não há mais temporizador
	anotacaoId = null;													// Desliga o salvamento (o item não existe mais; senão ele tentaria salvar de novo)
	abrirItem("planeta", planetaAbertoId);								// Abre a anotação principal (as pastas e notas são redesenhadas junto)
	return true;														// Avisa que reabriu
}

// Função que devolve os ids dos arquivos que vão embora junto com um item (o próprio arquivo, os da pasta e das subpastas, ou todos os do planeta)
function arquivosQueVaoJunto(tipo, id) {
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	if (tipo === "arquivo") return [id];								// O próprio arquivo
	if (tipo === "planeta") return dados.arquivos.filter(function (a) { return a.planetaId === id; }).map(function (a) { return a.id; });	// Todos os do planeta
	if (tipo === "pasta") {												// Os da pasta e das pastas de dentro dela
		const pastas = idsDaPastaEDescendentes(dados, id);				// A pasta e as de dentro (função do dados.js)
		return dados.arquivos.filter(function (a) { return pastas.has(a.pastaId); }).map(function (a) { return a.id; });	// Arquivos dessas pastas
	}
	return [];															// Uma nota não tem arquivos dentro
}

// Função que apaga o conteúdo dos arquivos no IndexedDB, sem esperar (se falhar, a faxina do arquivos.js apaga depois)
function apagarConteudos(ids) {
	ids.forEach(function (id) { apagarConteudo(id).catch(function () {}); });	// Apaga cada um (função do arquivos.js)
}

// Função que devolve o nome desta tela para o aviso "Desfazer" (o que foi apagado de dentro da anotação volta nela mesma)
function telaDaAnotacao() {
	return "anotacao:" + planetaAbertoId;								// Só muda se for a página de outra anotação
}

// Função que apaga o planeta, uma nota, uma pasta ou um arquivo: sem perguntar, porque o aviso "Desfazer" traz de volta; só pergunta quando não dá para guardar a cópia
function pedirApagar(tipo, id) {
	salvarAgora();														// Salva o que estiver pendente (para a cópia ter o texto de agora)
	const dados = carregar();											// Tudo o que está salvo (função do dados.js)
	const listas = { planeta: dados.planetas, nota: dados.notas, pasta: dados.pastas, arquivo: dados.arquivos };	// Onde procurar cada tipo
	const item = listas[tipo].find(function (x) { return x.id === id; });	// O que será apagado
	// Uma nota ou pasta que já foi apagada (em outra aba) não tem o que perguntar: só mostra as pastas e notas como estão de verdade
	if (!item && tipo !== "planeta") {
		if (!reabrirSeItemSumiu()) atualizarArvore();					// Se era o item aberto, abre a anotação principal; senão só redesenha as pastas e notas (função do arvore.js)
		return;															// Nada mais a fazer
	}
	// A anotação já foi apagada em outra aba: só volta ao sistema
	if (!item) {
		anotacaoId = null;												// Desliga o salvamento (não há mais o que salvar)
		voltar(true);													// Volta ao sistema
		return;															// Nada mais a fazer
	}
	// Uma anotação sem sistema (dados estranhos) não teria para onde voltar: essa é apagada com a pergunta
	const semSistema = tipo === "planeta" && !dados.sistemas.some(function (s) { return s.id === item.sistemaId; });	// O sistema dela sumiu?
	if (!semSistema && apagarDaPagina(tipo, id, true)) return;			// Apagou guardando a cópia (ou avisou que não deu)
	perguntarAntesDeApagar(tipo, id, item);								// Sem a cópia, pergunta antes
}

// Função que mostra, na janelinha de confirmação, o que será apagado para sempre e abre a janelinha (só quando não dá para guardar a cópia do "Desfazer")
function perguntarAntesDeApagar(tipo, id, item) {
	const dentro = tipo === "pasta" ? contarConteudoDaPasta(id) : (tipo === "planeta" ? contarConteudoDoPlaneta(id) : { pastas: 0, notas: 0 });	// O que há dentro (só o planeta e as pastas têm conteúdo; função do dados.js)
	const conteudo = descreverConteudo(dentro);							// Frase com o que há dentro (vazia se não há nada)
	alvoDoApagar = { tipo: tipo, id: id };								// Guarda o que a janelinha vai apagar
	const perguntas = { planeta: "Apagar esta anotação?", nota: "Apagar esta nota?", pasta: "Apagar esta pasta?", arquivo: "Apagar este arquivo?" };	// Pergunta de cada tipo
	tituloDoApagar.textContent = perguntas[tipo];						// Pergunta (textContent: texto seguro)
	dialogoNome.textContent = "“" + item.nome + "”";					// Nome na pergunta (textContent: texto seguro)
	if (tipo === "arquivo") restoDoApagar.textContent = " será apagado para sempre. Onde ele aparece no texto, vai ficar o aviso “Arquivo apagado”. Não dá para desfazer.";	// Arquivo (palavra masculina) e o que acontece no texto
	else restoDoApagar.textContent = " será apagada para sempre" + (conteudo ? ", junto com " + conteudo : "") + ". Não dá para desfazer.";	// Resto da frase, dizendo o que mais vai junto
	dialogoApagar.showModal();											// Abre a janelinha, travando a página de trás (o foco vai para "Cancelar")
}

// Função que apaga e acerta a página: o planeta leva de volta ao sistema (e as pastas e notas dele vão junto); uma nota ou pasta some das pastas e notas e, se o que estava aberto sumiu junto, abre a anotação principal
// "comDesfazer" true guarda antes uma cópia e mostra o aviso "Desfazer"; devolve false, sem apagar nada, se não deu para guardar a cópia
function apagarDaPagina(tipo, id, comDesfazer) {
	const conteudos = arquivosQueVaoJunto(tipo, id);					// Arquivos que vão embora junto
	const idAberto = anotacaoId;										// Guarda o id aberto, para voltar atrás se a gravação falhar
	const info = buscarAnotacao(planetaAbertoId);						// O planeta e o lugar dele
	if (tipo === "planeta") anotacaoId = null;							// Desliga o salvamento (senão ele recriaria a anotação ao sair da página)
	// O localStorage pode recusar a gravação
	try {
		const tela = tipo === "planeta" && info && info.sistema ? "sistema:" + info.sistema.id : telaDaAnotacao();	// Onde o aviso aparece: a anotação leva ao sistema; o resto fica aqui mesmo
		if (!comDesfazer) apagarItem(tipo, id);							// Apaga de vez (função do dados.js)
		else if (!apagarComDesfazer(tipo, id, tela, idAberto)) {		// Apaga guardando a cópia (função do desfazer.js)
			anotacaoId = idAberto;										// Não deu para guardar: nada mudou
			return false;												// Quem chama pergunta antes
		}
	} catch (erro) {
		anotacaoId = idAberto;											// Não apagou: a anotação continua aberta e editável
		mostrarEstado("Não foi possível apagar (armazenamento indisponível?)", true);	// Avisa o problema
		return true;													// Fica na página
	}
	if (!comDesfazer) apagarConteudos(conteudos);						// Apaga já o conteúdo dos arquivos (com a cópia guardada, ele espera o aviso fechar)
	// Apagar o planeta: é o que o "Apagar anotação" do menu faz
	if (tipo === "planeta") {
		voltar(true);													// Volta ao sistema (sem deixar a anotação apagada no histórico), onde o aviso aparece
		return true;													// Nada mais a fazer
	}
	// A nota aberta pode ter sido apagada (ela mesma ou a pasta dela): então abre a anotação principal; senão só redesenha as pastas e notas
	if (!reabrirSeItemSumiu()) {										// O item aberto continua existindo
		atualizarArvore();												// Redesenha as pastas e notas (função do arvore.js)
		if (conteudos.length > 0 && modoAtual === "ler") mostrarLeitura();	// Imagens apagadas que apareciam no texto viram o aviso "Arquivo apagado"
	}
	if (comDesfazer) acertarDesfazer(telaDaAnotacao());					// Mostra o aviso (função do desfazer.js)
	// O botão tocado (os três pontinhos do item apagado) sumiu: o foco não pode ficar perdido
	if (document.activeElement === null || document.activeElement === document.body) {
		if (comDesfazer) botaoDesfazer.focus({ preventScroll: true });	// Foco no "Desfazer" (botão do desfazer.js)
		else focarNoPlanetaDaArvore();									// Foco na anotação principal das pastas e notas (função do arvore.js)
	}
	return true;														// Apagou
}

// Função que mostra na página o que acabou de voltar pelo "Desfazer" (o pacote é o que o desfazer.js guardou)
function mostrarDevolvido(pacote) {
	const item = pacote.copia.find(function (c) { return c.item.id === pacote.id; }).item;	// O item que tinha sido apagado
	const pastaId = pacote.tipo === "pasta" ? item.paiId : item.pastaId;	// A pasta onde ele fica (ou null)
	if (pastaId) abrirPastasAteAqui(pastaId);							// As pastas até ele ficam abertas, para ele aparecer (função do arvore.js)
	if (pacote.aberto && buscarNota(pacote.aberto)) {					// A nota que estava aberta tinha ido junto
		abrirItem("nota", pacote.aberto);								// Volta a abrir
	} else {															// O que está aberto é o mesmo
		atualizarArvore();												// Redesenha as pastas e notas (função do arvore.js)
		if (pacote.arquivos.length > 0 && modoAtual === "ler") mostrarLeitura();	// As imagens voltam a aparecer no texto
	}
	devolverFocoAArvore({ tipo: pacote.tipo, id: pacote.id });			// O foco vai para o item (função do arvore.js)
}

// Função que apaga o que a janelinha perguntou
function apagarAlvo() {
	const alvo = alvoDoApagar;											// O que será apagado
	if (!alvo) return;													// Nada escolhido: nada a fazer
	alvoDoApagar = null;												// Esta confirmação é usada uma vez só
	dialogoApagar.close();												// Fecha a janelinha
	apagarDaPagina(alvo.tipo, alvo.id, false);							// Apaga de vez
}

// Botão "Cancelar": fecha a janelinha sem apagar nada
botaoCancelarApagar.addEventListener("click", function () {				// Evento de clique
	dialogoApagar.close();												// Fecha a janelinha (o foco volta para o botão de onde ela foi aberta)
});

// Clique no fundo escuro (fora do conteúdo): também cancela
dialogoApagar.addEventListener("click", function (evento) {				// Evento de clique na janelinha
	if (evento.target === dialogoApagar) dialogoApagar.close();			// O alvo é a própria janelinha só quando o clique foi no fundo
});

// Quando a janelinha fecha (por qualquer motivo, até com Esc): esquece o que ela ia apagar
dialogoApagar.addEventListener("close", function () {					// Evento disparado quando a janelinha fecha
	alvoDoApagar = null;												// Nada mais a apagar
});

// Botão "Apagar" da janelinha: confirma
botaoConfirmarApagar.addEventListener("click", apagarAlvo);				// Evento de clique

// Teclas da página: Esc sai do campo (ou, fora dos campos, volta) e Ctrl+S salva na hora
document.addEventListener("keydown", function (evento) {				// Evento de tecla pressionada
	// Ctrl+S (ou Cmd+S): em vez de abrir "Salvar página", salva a anotação agora
	if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "s") {
		evento.preventDefault();										// Impede a janela "Salvar página como…" do navegador
		salvarAgora();													// Salva agora
		return;															// Nada mais a fazer
	}
	if (evento.key !== "Escape") return;								// As outras teclas seguem normalmente
	if (document.querySelector("dialog[open]")) return;					// Com alguma janelinha aberta, o Esc só a fecha (o navegador faz isso sozinho)
	const ativo = document.activeElement;								// Elemento com o foco agora
	// Esc no texto: é o "Concluir" (volta a mostrar a anotação formatada, o que também salva); um segundo Esc volta
	if (ativo === campoTexto) {
		definirModo("ler");												// Salva e formata
		botaoEditar.focus();											// O foco vai para o botão "Editar" da barra (o campo sumiu)
		return;															// Não volta ainda
	}
	// Esc no nome: só sai do campo (isso também salva); um segundo Esc volta
	if (ativo === campoNome) {
		ativo.blur();													// Tira o foco do campo
		return;															// Não volta ainda
	}
	voltarUmNivel();													// Esc fora dos campos faz o mesmo que a seta da barra
});

/* ---------- Início ---------- */
mostrarAnotacao();														// Monta a página assim que ela abre