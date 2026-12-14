const CHAVE = "anotaverso";	// nome da "gaveta" no localStorage

// Função para criar o objeto inicial, caso não exista nada salvo ainda
function dadosVazios() {
	return { galaxias: [], sistemas: [], planetas: [] };
}

// Função para ler o objeto do localStorage, se não existir, retorna o objeto vazio (e confere as vagas dos planetas, ver numerarVagas)
function carregar() {
	// Obtém o texto ou null, caso não exista nada salvo ainda, do localStorage
	const texto = localStorage.getItem(CHAVE);

	// Se não existir nada salvo, retorna o objeto vazio
	if (!texto) return dadosVazios();

	// Transforma o texto em objeto
	const dados = JSON.parse(texto);

	// Se algum planeta ganhou ou trocou de vaga, grava a correção (acontece uma vez nos dados antigos e depois de importar um backup)
	if (numerarVagas(dados)) {
		// A gravação pode falhar (armazenamento cheio): então as vagas valem só nesta leitura, e a correção é tentada de novo na próxima
		try {
			salvar(dados);
		} catch (erro) {
			// Nada a fazer: o objeto devolvido já está com as vagas certas
		}
	}

	// Retorna o objeto
	return dados;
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

// Função que garante que todo planeta tem uma vaga (1, 2, 3...) e que dois planetas do mesmo sistema nunca ficam com a mesma
// A vaga decide a aparência, a órbita e a posição do planeta na tela (ver sistemas.js): o 1º planeta de um sistema é sempre igual, o 2º também, e apagar um planeta não muda a vaga dos outros
// Planeta sem vaga (dados antigos) ou com vaga repetida recebe a menor vaga livre do sistema, do mais antigo ao mais novo; quando duas vagas se repetem, o planeta mais antigo fica com ela
// Altera o objeto recebido e devolve true se algum planeta mudou de vaga (quem chama decide se grava)
function numerarVagas(dados) {
	if (!Array.isArray(dados.planetas)) return false;					// Sem lista de planetas, não há o que numerar
	const porSistema = new Map();										// Planetas agrupados pelo id do sistema
	for (const planeta of dados.planetas) {								// Para cada planeta
		if (!porSistema.has(planeta.sistemaId)) porSistema.set(planeta.sistemaId, []);	// Primeiro planeta deste sistema: cria o grupo
		porSistema.get(planeta.sistemaId).push(planeta);				// Coloca o planeta no grupo do seu sistema
	}
	let mudou = false;													// Vira true quando alguma vaga é dada ou trocada
	for (const grupo of porSistema.values()) {							// Para cada sistema
		// Do mais antigo ao mais novo: pela data de criação e, se forem iguais, pelo id (assim a ordem é a mesma em qualquer aparelho)
		grupo.sort(function (a, b) {
			const dataA = String(a.criadoEm || "");						// Data de criação de a (vazia se faltar)
			const dataB = String(b.criadoEm || "");						// Data de criação de b (vazia se faltar)
			if (dataA !== dataB) return dataA < dataB ? -1 : 1;			// Datas diferentes: a mais antiga vem primeiro
			const idA = String(a.id);									// Id de a
			const idB = String(b.id);									// Id de b
			return idA < idB ? -1 : (idA > idB ? 1 : 0);				// Datas iguais: desempata pelo id
		});
		const usadas = new Set();										// Vagas já ocupadas neste sistema
		const sobrando = [];											// Planetas que ainda precisam de vaga
		for (const planeta of grupo) {									// Para cada planeta, do mais antigo ao mais novo
			const valida = Number.isInteger(planeta.vaga) && planeta.vaga >= 1;	// A vaga é um número inteiro a partir de 1?
			if (valida && !usadas.has(planeta.vaga)) usadas.add(planeta.vaga);	// Vaga boa e livre: o planeta fica com ela
			else sobrando.push(planeta);								// Sem vaga, vaga inválida ou repetida: vai receber outra
		}
		let candidata = 1;												// Próxima vaga a testar
		for (const planeta of sobrando) {								// Para cada planeta sem vaga, do mais antigo ao mais novo
			while (usadas.has(candidata)) candidata++;					// Pula as vagas ocupadas
			planeta.vaga = candidata;									// Dá a vaga ao planeta
			usadas.add(candidata);										// Marca a vaga como ocupada
			mudou = true;												// Anota que houve mudança
		}
	}
	return mudou;														// Diz se algo mudou
}

// Função que devolve a menor vaga livre de um sistema (1, 2, 3...): um planeta novo ocupa o lugar deixado por um planeta apagado, em vez de ir para o fim
function menorVagaLivre(dados, sistemaId) {
	const usadas = new Set(dados.planetas.filter(p => p.sistemaId === sistemaId).map(p => p.vaga));	// Vagas ocupadas neste sistema
	let vaga = 1;														// Começa pela primeira
	while (usadas.has(vaga)) vaga++;									// Avança até achar uma vaga livre
	return vaga;														// Devolve a vaga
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
	// Cria o objeto (a vaga é a menor livre do sistema: define a aparência e o lugar do planeta e só muda se o planeta for apagado)
	const planeta = { id: gerarId(), sistemaId, nome, texto, vaga: menorVagaLivre(dados, sistemaId), criadoEm: agora, atualizadoEm: agora };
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