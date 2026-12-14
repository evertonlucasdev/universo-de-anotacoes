/* Aqui é feita a lógica da interface do usuário */

/* Elementos da Página */
const formGalaxia = document.querySelector("#form-galaxia");		// formulário de galáxias
const listaGalaxias = document.querySelector("#lista-galaxias");	// <ul> de galáxias
const selectGalaxia = document.querySelector("#select-galaxia");	// <select> de galáxias
const formSistema = document.querySelector("#form-sistema");		// formulário de sistemas
const listaSistemas = document.querySelector("#lista-sistemas");	// <ul> de sistemas
const selectSistema = document.querySelector("#select-sistema");	// <select> de sistemas
const formPlaneta = document.querySelector("#form-planeta");		// formulário de planetas
const listaPlanetas = document.querySelector("#lista-planetas");	// <ul> de planetas

/* ---------- Funções Auxiliares ---------- */
// Função que preenche um <select> com <option> a partir de uma lista de itens
function preencherSelect(select, itens) {
	const escolhido = select.value;	// Guarda o valor do item escolhido antes de limpar o select
	select.innerHTML = "";			// Limpa o select para não acumular opções antigas

	// Itera sobre os itens e cria uma <option> para cada um
	for (const item of itens) {
		const opcao = document.createElement("option"); // Cria uma nova <option>
		opcao.value = item.id;							// Define o valor da <option> como o id do item
		opcao.textContent = item.nome;					// Define o texto da <option> como o nome do item
		select.append(opcao);							// Adiciona a <option> ao <select>
	}

	// Se o item escolhido ainda existe na lista, mantém a seleção; caso contrário, seleciona o primeiro item (ou nenhum se a lista estiver vazia)
	if (itens.some(item => item.id === escolhido)) select.value = escolhido;
}

// Função que cria um item de lista (<li>) com nome, texto e botões de editar e apagar
function criarItem(nome, texto, aoEditar, aoApagar) {
	const item = document.createElement("li");			// Cria um novo elemento <li> para o item da lista
	const titulo = document.createElement("strong");	// Cria um elemento <strong> para o título do item
	titulo.textContent = nome;							// Define o texto do título como o nome do item
	item.append(titulo);								// Adiciona o título ao item da lista

	// Se houver texto, cria um parágrafo (<p>) e adiciona ao item da lista
	if (texto) {
		const paragrafo = document.createElement("p");	// Cria um elemento <p> para o texto do item
		paragrafo.textContent = texto;					// Define o texto do parágrafo como o texto do item
		item.append(paragrafo);							// Adiciona o parágrafo ao item da lista
	}

	const botaoEditar = document.createElement("button");	// Cria um botão de editar
	botaoEditar.textContent = "Editar";						// Define o texto do botão como "Editar"
	botaoEditar.addEventListener("click", aoEditar);		// Adiciona um evento de clique ao botão que chama a função aoEditar

	const botaoApagar = document.createElement("button");	// Cria um botão de apagar
	botaoApagar.textContent = "Apagar";						// Define o texto do botão como "Apagar"
	botaoApagar.addEventListener("click", aoApagar);		// Adiciona um evento de clique ao botão que chama a função aoApagar

	item.append(botaoEditar, botaoApagar);					// Adiciona os botões de editar e apagar ao item da lista
	return item;
}

/* ---------- Galáxias ---------- */
// Função que renderiza a lista de galáxias na interface do usuário
function renderizarGalaxias() {
	listaGalaxias.innerHTML = "";	// Limpa a lista de galáxias antes de renderizar novamente

	// Itera sobre cada galáxia retornada pela função listarGalaxias()
	for (const galaxia of listarGalaxias()) {
		// Cria um item de lista para cada galáxia com nome, botões de editar e apagar
		const item = criarItem(galaxia.nome, "",
			() => {
				const novoNome = prompt("Novo nome:", galaxia.nome);
				if (novoNome === null || novoNome.trim() === "") return;
				atualizarGalaxia(galaxia.id, novoNome.trim());
				renderizarTudo();
			},
			() => {
				if (!confirm("Apagar a galáxia e tudo dentro dela?")) return;
				deletarGalaxia(galaxia.id);
				renderizarTudo();
			}
		);
		listaGalaxias.append(item);	// Adiciona o item de galáxia à lista de galáxias na interface do usuário
	}
}

// Função que renderiza o select de galáxias na interface do usuário
function renderizarSelectGalaxias() {
	preencherSelect(selectGalaxia, listarGalaxias());	// Preenche o select de galáxias com as galáxias listadas
}

/* ---------- Sistemas ---------- */
// Lista os sistemas da galáxia escolhida no select
function renderizarSistemas() {
	listaSistemas.innerHTML = "";	// Limpa a lista de sistemas antes de renderizar novamente

	// Itera sobre cada sistema retornado pela função listarSistemas() para a galáxia selecionada
	for (const sistema of listarSistemas(selectGalaxia.value)) {
		// Cria um item de lista para cada sistema com nome, botões de editar e apagar
		const item = criarItem(sistema.nome, "",
			() => {
				const novoNome = prompt("Novo nome:", sistema.nome);
				if (novoNome === null || novoNome.trim() === "") return;
				atualizarSistema(sistema.id, novoNome.trim());
				renderizarTudo();
			},
			() => {
				if (!confirm("Apagar o sistema e todos os planetas dele?")) return;
				deletarSistema(sistema.id);
				renderizarTudo();
			}
		);
		listaSistemas.append(item);	// Adiciona o item de sistema à lista de sistemas na interface do usuário
	}
}

// Função que renderiza o select de sistemas na interface do usuário
function renderizarSelectSistemas() {
	preencherSelect(selectSistema, listarSistemas(selectGalaxia.value));	// Preenche o select de sistemas com os sistemas da galáxia selecionada
}

/* ---------- Planetas ---------- */
// Lista os planetas do sistema escolhido no select
function renderizarPlanetas() {
	listaPlanetas.innerHTML = "";	// Limpa a lista de planetas antes de renderizar novamente

	// Itera sobre cada planeta retornado pela função listarPlanetas() para o sistema selecionado
	for (const planeta of listarPlanetas(selectSistema.value)) {
		// Cria um item de lista para cada planeta com nome, texto, botões de editar e apagar
		const item = criarItem(planeta.nome, planeta.texto,
			() => {
				const novoNome = prompt("Novo nome:", planeta.nome);
				if (novoNome === null || novoNome.trim() === "") return;
				const novoTexto = prompt("Novo texto:", planeta.texto);
				if (novoTexto === null) return;
				atualizarPlaneta(planeta.id, novoNome.trim(), novoTexto);
				renderizarPlanetas();
			},
			() => {
				if (!confirm("Apagar este planeta?")) return;
				deletarPlaneta(planeta.id);
				renderizarPlanetas();
			}
		);
		listaPlanetas.append(item);	// Adiciona o item de planeta à lista de planetas na interface do usuário
	}
}

/* ---------- Tudo junto ---------- */
// Função que renderiza tudo: galáxias, select de galáxias, sistemas, select de sistemas e planetas
function renderizarTudo() {
	renderizarGalaxias();
	renderizarSelectGalaxias();
	renderizarSistemas();
	renderizarSelectSistemas();
	renderizarPlanetas();
}

/* ---------- Eventos ---------- */
// Adiciona um evento de submit ao formulário de galáxias
formGalaxia.addEventListener("submit", (event) => {
	event.preventDefault();									// Evita que o formulário seja enviado e a página seja recarregada
	const nome = formGalaxia.elements.nome.value.trim();	// Obtém o valor do campo de nome e remove espaços em branco no início e no final
	// Sem nome, não cria nada
	if (nome === "") return;
	criarGalaxia(nome);		// Chama a função criarGalaxia para adicionar uma nova galáxia com o nome fornecido
	formGalaxia.reset();	// Limpa o formulário após a criação da galáxia
	renderizarTudo();		// Atualiza a interface do usuário para refletir a nova galáxia
});

// Adiciona um evento de submit ao formulário de sistemas
formSistema.addEventListener("submit", (event) => {
	event.preventDefault();									// Evita que o formulário seja enviado e a página seja recarregada
	const nome = formSistema.elements.nome.value.trim();	// Obtém o valor do campo de nome e remove espaços em branco no início e no final
	// Sem nome ou sem galáxia escolhida, não cria nada
	if (nome === "" || selectGalaxia.value === "") return;
	criarSistema(selectGalaxia.value, nome);	// Adiciona um novo sistema à galáxia selecionada com o nome fornecido
	formSistema.reset();						// Limpa o formulário após a criação do sistema
	renderizarTudo();							// Atualiza a interface do usuário para refletir o novo sistema
});

// Adiciona um evento de submit ao formulário de planetas
formPlaneta.addEventListener("submit", (event) => {
	event.preventDefault();									// Evita que o formulário seja enviado e a página seja recarregada
	const nome = formPlaneta.elements.nome.value.trim();	// Obtém o valor do campo de nome e remove espaços em branco no início e no final
	const texto = formPlaneta.elements.texto.value.trim();	// Obtém o valor do campo de texto e remove espaços em branco no início e no final
	// Sem nome ou sem sistema escolhido, não cria nada
	if (nome === "" || selectSistema.value === "") return;
	criarPlaneta(selectSistema.value, nome, texto);		// Adiciona um novo planeta ao sistema selecionado com o nome e texto fornecidos
	formPlaneta.reset();								// Limpa o formulário após a criação do planeta
	renderizarPlanetas();								// Atualiza a interface do usuário para refletir o novo planeta
});

// Trocou a galáxia: redesenha sistemas, o select de sistemas e planetas
selectGalaxia.addEventListener("change", () => {
	renderizarSistemas();		// Atualiza a lista de sistemas com os sistemas da galáxia selecionada
	renderizarSelectSistemas();	// Atualiza o select de sistemas com os sistemas da galáxia selecionada
	renderizarPlanetas();		// Atualiza a lista de planetas com os planetas do sistema selecionado
});

// Trocou o sistema: redesenha os planetas
selectSistema.addEventListener("change", renderizarPlanetas);

// Desenha tudo ao abrir a página
renderizarTudo();