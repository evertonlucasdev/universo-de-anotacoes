const CHAVE = "anotaverso";	// nome da "gaveta" no localStorage

// Função para criar o objeto inicial, caso não exista nada salvo ainda
function dadosVazios() {
	return { galaxias: [], sistemas: [], planetas: [] };
}

// Função para ler o objeto do localStorage, se não existir, retorna o objeto vazio
function carregar() {
	// Obtém o texto ou null, caso não exista nada salvo ainda, do localStorage
	const texto = localStorage.getItem(CHAVE);

	// Se existir, retorna o texto como objeto, senão retorna o objeto vazio
	return texto ? JSON.parse(texto) : dadosVazios();
}

// Função para salvar o objeto no localStorage, sobrescrevendo o que já existia
function salvar(dados) {
	localStorage.setItem(CHAVE, JSON.stringify(dados));
}

// Função para gerar um id único
function gerarId() {
	// Se existir (só em contexto seguro), usa a função nativa para gerar um UUID
	if (crypto.randomUUID) return crypto.randomUUID();

	// Senão, gera um id baseado no timestamp e um número aleatório
	return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// Função para criar uma nova galáxia, salvando no localStorage
function criarGalaxia(nome) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Armazena a data e hora atual em formato ISO 8601
	const agora = new Date().toISOString();
	// Cria o objeto
	const galaxia = { id: gerarId(), nome, criadoEm: agora, atualizadoEm: agora };
	// Adiciona o objeto no array de galáxias
	dados.galaxias.push(galaxia);
	// Salva o objeto de volta no localStorage
	salvar(dados);

	return galaxia;
}

// Função para criar um novo sistema dentro de uma galáxia
function criarSistema(galaxiaId, nome) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Procura a galáxia "mãe" pelo id
	const galaxia = dados.galaxias.find(g => g.id === galaxiaId);
	// Se não existir, não cria nada
	if (!galaxia) return null;
	// Armazena a data e hora atual em formato ISO 8601
	const agora = new Date().toISOString();
	// Cria o objeto
	const sistema = { id: gerarId(), galaxiaId, nome, criadoEm: agora, atualizadoEm: agora };
	// Adiciona o objeto no array de sistemas
	dados.sistemas.push(sistema);
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return sistema;
}

// Função para criar um novo planeta dentro de um sistema
function criarPlaneta(sistemaId, nome, texto = "") {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Procura o sistema "mãe" pelo id
	const sistema = dados.sistemas.find(s => s.id === sistemaId);
	// Se não existir, não cria nada
	if (!sistema) return null;
	// Armazena a data e hora atual em formato ISO 8601
	const agora = new Date().toISOString();
	// Cria o objeto
	const planeta = { id: gerarId(), sistemaId, nome, texto, criadoEm: agora, atualizadoEm: agora };
	// Adiciona o objeto no array de planetas
	dados.planetas.push(planeta);
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return planeta;
}

// Função para atualizar o nome de uma galáxia, salvando no localStorage
function atualizarGalaxia(galaxiaId, nome) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Procura a galáxia pelo id
	const galaxia = dados.galaxias.find(g => g.id === galaxiaId);
	if (!galaxia) return null; // Se não existir, não atualiza nada
	// Atualiza o nome
	galaxia.nome = nome;
	// Atualiza a data e hora de atualização
	galaxia.atualizadoEm = new Date().toISOString();
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return galaxia;
}


// Função para atualizar o nome de um sistema, salvando no localStorage
function atualizarSistema(sistemaId, nome) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Procura o sistema pelo id
	const sistema = dados.sistemas.find(s => s.id === sistemaId);
	if (!sistema) return null; // Se não existir, não atualiza nada
	// Atualiza o nome
	sistema.nome = nome;
	// Atualiza a data e hora de atualização
	sistema.atualizadoEm = new Date().toISOString();
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return sistema;
}

// Função para atualizar o nome e o texto de um planeta, salvando no localStorage
function atualizarPlaneta(planetaId, nome, texto) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Procura o planeta pelo id
	const planeta = dados.planetas.find(p => p.id === planetaId);
	if (!planeta) return null; // Se não existir, não atualiza nada
	// Atualiza o nome e o texto
	planeta.nome = nome;
	planeta.texto = texto;
	// Atualiza a data e hora de atualização
	planeta.atualizadoEm = new Date().toISOString();
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return planeta;
}

// Função para listar todas as galáxias, retornando um array
function listarGalaxias() {
	return carregar().galaxias;
}

// Função para listar todos os sistemas de uma galáxia, retornando um array
function listarSistemas(galaxiaId) {
	return carregar().sistemas.filter(s => s.galaxiaId === galaxiaId);
}

// Função para listar todos os planetas de um sistema, retornando um array
function listarPlanetas(sistemaId) {
	return carregar().planetas.filter(p => p.sistemaId === sistemaId);
}

// Função para deletar uma galáxia, salvando no localStorage
function deletarGalaxia(galaxiaId) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// 1. Guarda os ids dos sistemas dessa galáxia ANTES de apagá-los
	const idsSistemas = dados.sistemas.filter(s => s.galaxiaId === galaxiaId).map(s => s.id);
	// 2. Remove os planetas desses sistemas
	dados.planetas = dados.planetas.filter(p => !idsSistemas.includes(p.sistemaId));
	// 3. Remove os sistemas e, por último, a galáxia
	dados.sistemas = dados.sistemas.filter(s => s.galaxiaId !== galaxiaId);
	dados.galaxias = dados.galaxias.filter(g => g.id !== galaxiaId);
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return true;
}

// Função para deletar um sistema, salvando no localStorage
function deletarSistema(sistemaId) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Remove o sistema do array e todos os planetas relacionados
	dados.sistemas = dados.sistemas.filter(s => s.id !== sistemaId);
	dados.planetas = dados.planetas.filter(p => p.sistemaId !== sistemaId);
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return true;
}

// Função para deletar um planeta, salvando no localStorage
function deletarPlaneta(planetaId) {
	// Armazena o objeto do localStorage
	const dados = carregar();
	// Remove o planeta do array
	dados.planetas = dados.planetas.filter(p => p.id !== planetaId);
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return true;
}
