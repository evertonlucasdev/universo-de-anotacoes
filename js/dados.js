const CHAVE = "anotaverso";	// nome da "gaveta" no localStorage
const PROFUNDIDADE_MAXIMA_DE_PASTAS = 6;	// quantas pastas, uma dentro da outra, cabem num planeta (a pasta que fica direto no planeta é a de nível 1)

// Função para criar o objeto inicial, caso não exista nada salvo ainda
function dadosVazios() {
	return { galaxias: [], sistemas: [], planetas: [], pastas: [], notas: [], arquivos: [] };
}

// Função para ler o objeto do localStorage, se não existir, retorna o objeto vazio (e confere as vagas dos planetas, ver numerarVagas, e o lugar das pastas e das notas, ver repararPastasENotas)
function carregar() {
	// Obtém o texto ou null, caso não exista nada salvo ainda, do localStorage
	const texto = localStorage.getItem(CHAVE);

	// Se não existir nada salvo, retorna o objeto vazio
	if (!texto) return dadosVazios();

	// Transforma o texto em objeto
	const dados = JSON.parse(texto);

	// Dados salvos antes das pastas e das notas existirem não têm essas listas: cria as listas vazias (só na memória; elas vão para o localStorage na próxima gravação)
	garantirListas(dados);

	// Se algum planeta ganhou ou trocou de vaga, ou se alguma pasta ou nota estava fora do lugar, grava a correção (acontece uma vez nos dados antigos e depois de importar um backup)
	const vagasMudaram = numerarVagas(dados);
	const lugaresMudaram = repararPastasENotas(dados);
	if (vagasMudaram || lugaresMudaram) {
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
	// 2. Remove os planetas desses sistemas (e as pastas e notas de dentro deles)
	removerPastasENotasDosPlanetas(dados, dados.planetas.filter(p => idsSistemas.includes(p.sistemaId)).map(p => p.id));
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
	// Remove o sistema do array e todos os planetas relacionados (e as pastas e notas de dentro deles)
	removerPastasENotasDosPlanetas(dados, dados.planetas.filter(p => p.sistemaId === sistemaId).map(p => p.id));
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
	// Remove o planeta do array, junto com as pastas e as notas de dentro dele
	removerPastasENotasDosPlanetas(dados, [planetaId]);
	dados.planetas = dados.planetas.filter(p => p.id !== planetaId);
	// Salva o objeto de volta no localStorage
	salvar(dados);
	
	return true;
}


/* ---------- Pastas e notas de dentro de um planeta ---------- */
// Cada planeta é uma anotação (o nome e o texto dele são a anotação principal) e pode ter também pastas e notas, como numa árvore de arquivos
// Pasta: { id, planetaId, paiId, nome, criadoEm, atualizadoEm }, em que paiId é a pasta onde ela está (null: direto no planeta)
// Nota: { id, planetaId, pastaId, nome, texto, criadoEm, atualizadoEm }, em que pastaId é a pasta onde ela está (null: direto no planeta)
// Arquivo: { id, planetaId, pastaId, nome, tipo, tamanho, largura, altura, criadoEm, atualizadoEm }, em que tipo é o formato ("image/jpeg", "application/pdf"...), tamanho é em bytes e largura e altura só existem nas imagens; aqui fica só a ficha do arquivo: o conteúdo (os bytes) fica no IndexedDB, guardado pelo arquivos.js com o mesmo id
// Os dados antigos não têm essas listas: elas nascem vazias e as anotações de antes continuam exatamente como estavam

// Função que garante que as listas de pastas, de notas e de arquivos existem (dados de antes delas existirem não as têm); altera só o objeto recebido, na memória
function garantirListas(dados) {
	if (!Array.isArray(dados.pastas)) dados.pastas = [];				// Sem lista de pastas: cria uma vazia
	if (!Array.isArray(dados.notas)) dados.notas = [];					// Sem lista de notas: cria uma vazia
	if (!Array.isArray(dados.arquivos)) dados.arquivos = [];			// Sem lista de arquivos: cria uma vazia
}

// Função que devolve o nome sem espaços nas pontas (um nome só de espaços vira texto vazio)
function limparNome(nome) {
	return String(nome === undefined || nome === null ? "" : nome).trim();	// Texto sem os espaços do começo e do fim
}

// Função que confere o lugar de cada pasta e de cada nota e conserta o que estiver errado: pasta ou nota que diz estar numa pasta que não existe (ou que é de outro planeta), pasta dentro dela mesma (ciclo) e pasta funda demais
// O que não tem conserto simples volta para dentro do planeta, sem apagar nada
// Altera o objeto recebido e devolve true se algo foi consertado (quem chama decide se grava)
function repararPastasENotas(dados) {
	let mudou = false;													// Vira true quando algo é consertado
	const pastasPorId = new Map();										// Pastas achadas pelo id
	for (const pasta of dados.pastas) pastasPorId.set(pasta.id, pasta);	// Preenche o mapa
	for (const pasta of dados.pastas) {									// Para cada pasta
		if (pasta.paiId === undefined) pasta.paiId = null;				// Sem o campo: está direto no planeta (não conta como conserto, porque não há nada a gravar)
		if (pasta.paiId === null) continue;								// Direto no planeta: está certo
		const pai = pastasPorId.get(pasta.paiId);						// A pasta onde ela diz estar
		if (!pai || pai === pasta || pai.planetaId !== pasta.planetaId) {	// Pasta que não existe, é ela mesma ou é de outro planeta
			pasta.paiId = null;											// Volta para dentro do planeta
			mudou = true;												// Anota o conserto
		}
	}
	for (const pasta of dados.pastas) {									// Para cada pasta, de novo (agora todo pai existe): procura ciclos e pastas fundas demais
		let nivel = 1;													// Nível da pasta (1: direto no planeta)
		let atual = pasta;												// Pasta em que a subida está
		const vistas = new Set([pasta.id]);								// Pastas por onde a subida já passou
		while (atual.paiId !== null) {									// Enquanto houver uma pasta acima
			const pai = pastasPorId.get(atual.paiId);					// A pasta de cima
			if (vistas.has(pai.id)) {									// Voltou a uma pasta já vista: há um ciclo
				atual.paiId = null;										// Corta o elo que fecha o ciclo: esta pasta passa a ficar direto no planeta
				mudou = true;											// Anota o conserto
				break;													// Chega de subir
			}
			if (nivel >= PROFUNDIDADE_MAXIMA_DE_PASTAS) {				// Mais uma pasta acima passaria do limite de níveis
				pasta.paiId = null;										// A pasta funda demais (a de onde a subida começou) passa a ficar direto no planeta; as de cima continuam onde estavam
				mudou = true;											// Anota o conserto
				break;													// Chega de subir
			}
			vistas.add(pai.id);											// Anota a pasta por onde passou
			atual = pai;												// Sobe um nível
			nivel++;													// Conta o nível
		}
	}
	for (const nota of dados.notas) {									// Para cada nota
		if (nota.pastaId === undefined) nota.pastaId = null;			// Sem o campo: está direto no planeta (não conta como conserto)
		if (nota.pastaId === null) continue;							// Direto no planeta: está certo
		const pasta = pastasPorId.get(nota.pastaId);					// A pasta onde ela diz estar
		if (!pasta || pasta.planetaId !== nota.planetaId) {				// Pasta que não existe ou é de outro planeta
			nota.pastaId = null;										// Volta para dentro do planeta
			mudou = true;												// Anota o conserto
		}
	}
	for (const arquivo of dados.arquivos) {								// Para cada arquivo (a mesma conferência das notas)
		if (arquivo.pastaId === undefined) arquivo.pastaId = null;		// Sem o campo: está direto no planeta (não conta como conserto)
		if (arquivo.pastaId === null) continue;							// Direto no planeta: está certo
		const pasta = pastasPorId.get(arquivo.pastaId);					// A pasta onde ele diz estar
		if (!pasta || pasta.planetaId !== arquivo.planetaId) {			// Pasta que não existe ou é de outro planeta
			arquivo.pastaId = null;										// Volta para dentro do planeta
			mudou = true;												// Anota o conserto
		}
	}
	return mudou;														// Diz se algo foi consertado
}

// Função que devolve o nível de uma pasta: 1 para a que fica direto no planeta, 2 para a que fica dentro dela, e assim por diante
function profundidadeDaPasta(dados, pasta) {
	let nivel = 1;														// Nível da pasta
	let atual = pasta;													// Pasta em que a subida está
	const vistas = new Set([pasta.id]);									// Pastas por onde a subida já passou (protege de ciclos)
	while (atual.paiId) {												// Enquanto houver uma pasta acima
		const pai = dados.pastas.find(p => p.id === atual.paiId);		// A pasta de cima
		if (!pai || vistas.has(pai.id)) break;							// Não existe (ou é ciclo): chega de subir
		vistas.add(pai.id);												// Anota a pasta por onde passou
		atual = pai;													// Sobe um nível
		nivel++;														// Conta o nível
	}
	return nivel;														// Nível encontrado
}

// Função que devolve quantos níveis tem uma pasta contando com o que há dentro dela: 1 se não tem subpastas, 2 se tem subpastas mas elas não têm, e assim por diante
function alturaDaPasta(dados, pastaId) {
	let altura = 1;														// Altura encontrada
	let nivelAtual = new Set([pastaId]);								// Pastas do nível em que a descida está
	const vistas = new Set([pastaId]);									// Pastas por onde a descida já passou (protege de ciclos)
	while (true) {														// Desce um nível por volta
		const proximo = new Set();										// Pastas do nível de baixo
		for (const pasta of dados.pastas) {								// Para cada pasta
			if (nivelAtual.has(pasta.paiId) && !vistas.has(pasta.id)) {	// Está dentro de uma pasta do nível atual e ainda não foi vista
				proximo.add(pasta.id);									// Entra no nível de baixo
				vistas.add(pasta.id);									// Anota a pasta
			}
		}
		if (proximo.size === 0) return altura;							// Não há mais nada embaixo: a altura é esta
		altura++;														// Mais um nível
		nivelAtual = proximo;											// Desce
	}
}

// Função que devolve um conjunto com o id da pasta e os ids de todas as pastas que estão dentro dela (em qualquer nível)
function idsDaPastaEDescendentes(dados, pastaId) {
	const ids = new Set([pastaId]);										// Começa só com a própria pasta
	let achouNovas = true;												// Enquanto aparecerem pastas novas, continua procurando
	while (achouNovas) {												// Uma volta por nível
		achouNovas = false;												// Ainda não achou nada nesta volta
		for (const pasta of dados.pastas) {								// Para cada pasta
			if (!ids.has(pasta.id) && ids.has(pasta.paiId)) {			// Está dentro de uma pasta do conjunto e ainda não entrou
				ids.add(pasta.id);										// Entra no conjunto
				achouNovas = true;										// Pode haver pastas dentro dela
			}
		}
	}
	return ids;															// Conjunto pronto
}

// Função que apaga as pastas, as notas e as fichas dos arquivos dos planetas recebidos (altera o objeto recebido; quem chama salva)
// O conteúdo dos arquivos, no IndexedDB, é apagado depois pela faxina do arquivos.js (ela apaga o conteúdo que ficou sem ficha)
function removerPastasENotasDosPlanetas(dados, idsDosPlanetas) {
	const apagar = new Set(idsDosPlanetas);								// Ids dos planetas que estão indo embora
	dados.pastas = dados.pastas.filter(p => !apagar.has(p.planetaId));	// Fica só quem é de outro planeta
	dados.notas = dados.notas.filter(n => !apagar.has(n.planetaId));	// Fica só quem é de outro planeta
	dados.arquivos = dados.arquivos.filter(a => !apagar.has(a.planetaId));	// Fica só quem é de outro planeta
}

// Função para listar todas as pastas de um planeta, retornando um array (em qualquer nível)
function listarPastas(planetaId) {
	return carregar().pastas.filter(p => p.planetaId === planetaId);	// Pastas deste planeta
}

// Função para listar todas as notas de um planeta, retornando um array (em qualquer pasta)
function listarNotas(planetaId) {
	return carregar().notas.filter(n => n.planetaId === planetaId);		// Notas deste planeta
}

// Função que conta o que há dentro de uma pasta (sem contar a própria pasta): devolve { pastas, notas, arquivos }
function contarConteudoDaPasta(pastaId) {
	const dados = carregar();											// Tudo o que está salvo
	const ids = idsDaPastaEDescendentes(dados, pastaId);				// A pasta e as pastas de dentro dela
	return { pastas: ids.size - 1, notas: dados.notas.filter(n => ids.has(n.pastaId)).length, arquivos: dados.arquivos.filter(a => ids.has(a.pastaId)).length };	// Subpastas (menos a própria pasta), notas e arquivos de dentro
}

// Função que conta as pastas, as notas e os arquivos de um planeta: devolve { pastas, notas, arquivos }
function contarConteudoDoPlaneta(planetaId) {
	const dados = carregar();											// Tudo o que está salvo
	return { pastas: dados.pastas.filter(p => p.planetaId === planetaId).length, notas: dados.notas.filter(n => n.planetaId === planetaId).length, arquivos: dados.arquivos.filter(a => a.planetaId === planetaId).length };	// Pastas, notas e arquivos deste planeta
}

// Função para criar uma pasta dentro de um planeta (paiId é a pasta onde ela fica; null: direto no planeta); devolve null se o planeta ou a pasta não existirem, se o nome for vazio ou se passar do limite de níveis
function criarPasta(planetaId, paiId, nome) {
	const dados = carregar();											// Tudo o que está salvo
	if (!dados.planetas.some(p => p.id === planetaId)) return null;		// O planeta não existe: não cria nada
	const nomeLimpo = limparNome(nome);									// Nome sem espaços nas pontas
	if (nomeLimpo === "") return null;									// Pasta sem nome não existe
	if (paiId) {														// Se ela vai ficar dentro de outra pasta
		const pai = dados.pastas.find(p => p.id === paiId && p.planetaId === planetaId);	// A pasta de cima (precisa ser deste planeta)
		if (!pai) return null;											// Não existe: não cria nada
		if (profundidadeDaPasta(dados, pai) >= PROFUNDIDADE_MAXIMA_DE_PASTAS) return null;	// Já está no último nível: não cabe mais uma pasta dentro
	}
	const agora = new Date().toISOString();								// Data e hora atuais em formato ISO 8601
	const pasta = { id: gerarId(), planetaId, paiId: paiId || null, nome: nomeLimpo, criadoEm: agora, atualizadoEm: agora };	// O objeto da pasta
	dados.pastas.push(pasta);											// Entra na lista de pastas
	salvar(dados);														// Grava
	return pasta;														// Devolve a pasta criada
}

// Função para criar uma nota dentro de um planeta (pastaId é a pasta onde ela fica; null: direto no planeta); devolve null se o planeta ou a pasta não existirem ou se o nome for vazio
function criarNota(planetaId, pastaId, nome, texto = "") {
	const dados = carregar();											// Tudo o que está salvo
	if (!dados.planetas.some(p => p.id === planetaId)) return null;		// O planeta não existe: não cria nada
	const nomeLimpo = limparNome(nome);									// Nome sem espaços nas pontas
	if (nomeLimpo === "") return null;									// Nota sem nome não existe
	if (pastaId && !dados.pastas.some(p => p.id === pastaId && p.planetaId === planetaId)) return null;	// A pasta não existe (ou é de outro planeta): não cria nada
	const agora = new Date().toISOString();								// Data e hora atuais em formato ISO 8601
	const nota = { id: gerarId(), planetaId, pastaId: pastaId || null, nome: nomeLimpo, texto, criadoEm: agora, atualizadoEm: agora };	// O objeto da nota
	dados.notas.push(nota);												// Entra na lista de notas
	salvar(dados);														// Grava
	return nota;														// Devolve a nota criada
}

// Função para trocar o nome de uma pasta; devolve null se ela não existir ou se o nome for vazio
function atualizarPasta(pastaId, nome) {
	const dados = carregar();											// Tudo o que está salvo
	const pasta = dados.pastas.find(p => p.id === pastaId);				// Procura a pasta pelo id
	const nomeLimpo = limparNome(nome);									// Nome sem espaços nas pontas
	if (!pasta || nomeLimpo === "") return null;						// Não existe ou o nome é vazio: não atualiza nada
	pasta.nome = nomeLimpo;												// Troca o nome
	pasta.atualizadoEm = new Date().toISOString();						// Atualiza a data e hora de atualização
	salvar(dados);														// Grava
	return pasta;														// Devolve a pasta
}

// Função para atualizar o nome e o texto de uma nota, salvando no localStorage (igual à atualizarPlaneta); devolve null se a nota não existir
function atualizarNota(notaId, nome, texto) {
	const dados = carregar();											// Tudo o que está salvo
	const nota = dados.notas.find(n => n.id === notaId);				// Procura a nota pelo id
	if (!nota) return null;												// Não existe: não atualiza nada
	nota.nome = nome;													// Troca o nome
	nota.texto = texto;													// Troca o texto
	nota.atualizadoEm = new Date().toISOString();						// Atualiza a data e hora de atualização
	salvar(dados);														// Grava
	return nota;														// Devolve a nota
}

// Função que muda uma pasta de lugar (novoPaiId é a pasta de destino; null: direto no planeta); devolve null se o destino não servir: não existe, é de outro planeta, é a própria pasta ou uma pasta de dentro dela, ou faria a árvore passar do limite de níveis
function moverPasta(pastaId, novoPaiId) {
	const dados = carregar();											// Tudo o que está salvo
	const pasta = dados.pastas.find(p => p.id === pastaId);				// A pasta que vai mudar de lugar
	if (!pasta) return null;											// Não existe: não move nada
	const destino = novoPaiId ? dados.pastas.find(p => p.id === novoPaiId) : null;	// A pasta de destino (null: direto no planeta)
	if (novoPaiId && (!destino || destino.planetaId !== pasta.planetaId)) return null;	// Destino que não existe ou é de outro planeta
	if (destino) {														// Se vai para dentro de outra pasta
		if (idsDaPastaEDescendentes(dados, pastaId).has(destino.id)) return null;	// Não dá para ir para dentro de si mesma nem de uma pasta que está dentro dela
		if (profundidadeDaPasta(dados, destino) + alturaDaPasta(dados, pastaId) > PROFUNDIDADE_MAXIMA_DE_PASTAS) return null;	// A pasta e o que há dentro dela passariam do limite de níveis
	}
	const novoPai = destino ? destino.id : null;						// Id do novo pai (ou null)
	if ((pasta.paiId || null) === novoPai) return pasta;				// Já está lá: nada a fazer (a data de atualização não muda)
	pasta.paiId = novoPai;												// Muda de lugar
	pasta.atualizadoEm = new Date().toISOString();						// Atualiza a data e hora de atualização (é ela que leva a mudança para outros aparelhos no backup)
	salvar(dados);														// Grava
	return pasta;														// Devolve a pasta
}

// Função que muda uma nota de lugar (novaPastaId é a pasta de destino; null: direto no planeta); devolve null se a nota não existir ou se o destino não existir ou for de outro planeta
function moverNota(notaId, novaPastaId) {
	const dados = carregar();											// Tudo o que está salvo
	const nota = dados.notas.find(n => n.id === notaId);				// A nota que vai mudar de lugar
	if (!nota) return null;												// Não existe: não move nada
	if (novaPastaId && !dados.pastas.some(p => p.id === novaPastaId && p.planetaId === nota.planetaId)) return null;	// Destino que não existe ou é de outro planeta
	const destino = novaPastaId || null;								// Id da pasta de destino (ou null)
	if ((nota.pastaId || null) === destino) return nota;				// Já está lá: nada a fazer (a data de atualização não muda)
	nota.pastaId = destino;												// Muda de lugar
	nota.atualizadoEm = new Date().toISOString();						// Atualiza a data e hora de atualização (é ela que leva a mudança para outros aparelhos no backup)
	salvar(dados);														// Grava
	return nota;														// Devolve a nota
}

// Função para deletar uma pasta, com tudo o que há dentro dela (subpastas, notas e fichas de arquivos), salvando no localStorage
function deletarPasta(pastaId) {
	const dados = carregar();											// Tudo o que está salvo
	const ids = idsDaPastaEDescendentes(dados, pastaId);				// A pasta e as pastas de dentro dela
	dados.notas = dados.notas.filter(n => !ids.has(n.pastaId));			// Apaga as notas que estavam em alguma dessas pastas
	dados.arquivos = dados.arquivos.filter(a => !ids.has(a.pastaId));	// Apaga as fichas dos arquivos dessas pastas (o conteúdo vai embora na faxina do arquivos.js)
	dados.pastas = dados.pastas.filter(p => !ids.has(p.id));			// Apaga as pastas
	salvar(dados);														// Grava

	return true;														// Deu certo
}

// Função para deletar uma nota, salvando no localStorage
function deletarNota(notaId) {
	const dados = carregar();											// Tudo o que está salvo
	dados.notas = dados.notas.filter(n => n.id !== notaId);				// Apaga a nota
	salvar(dados);														// Grava

	return true;														// Deu certo
}


/* ---------- Fichas dos arquivos (imagens e PDFs) ---------- */
// Aqui ficam só as fichas (nome, formato, tamanho, lugar); o conteúdo de cada arquivo é guardado no IndexedDB pelo arquivos.js, com o mesmo id

// Função para listar as fichas dos arquivos de um planeta, retornando um array (em qualquer pasta)
function listarArquivos(planetaId) {
	return carregar().arquivos.filter(a => a.planetaId === planetaId);	// Arquivos deste planeta
}

// Função para criar a ficha de um arquivo cujo conteúdo já foi guardado com o id recebido (pastaId: null é direto no planeta); "info" traz { nome, tipo, tamanho, largura, altura }
// Devolve null se o planeta ou a pasta não existirem ou se o nome for vazio
function criarArquivo(id, planetaId, pastaId, info) {
	const dados = carregar();											// Tudo o que está salvo
	if (!dados.planetas.some(p => p.id === planetaId)) return null;		// O planeta não existe: não cria nada
	const nomeLimpo = limparNome(info.nome);							// Nome sem espaços nas pontas
	if (nomeLimpo === "") return null;									// Arquivo sem nome não existe
	if (pastaId && !dados.pastas.some(p => p.id === pastaId && p.planetaId === planetaId)) return null;	// A pasta não existe (ou é de outro planeta): não cria nada
	const agora = new Date().toISOString();								// Data e hora atuais em formato ISO 8601
	const arquivo = { id, planetaId, pastaId: pastaId || null, nome: nomeLimpo, tipo: info.tipo, tamanho: info.tamanho, criadoEm: agora, atualizadoEm: agora };	// A ficha do arquivo
	if (info.largura && info.altura) {									// Imagens: guarda o tamanho em pixels (a página reserva o espaço da imagem antes de ela carregar)
		arquivo.largura = info.largura;									// Largura em pixels
		arquivo.altura = info.altura;									// Altura em pixels
	}
	dados.arquivos.push(arquivo);										// Entra na lista de arquivos
	salvar(dados);														// Grava
	return arquivo;														// Devolve a ficha criada
}

// Função para trocar o nome de um arquivo; devolve null se ele não existir ou se o nome for vazio
function atualizarArquivo(arquivoId, nome) {
	const dados = carregar();											// Tudo o que está salvo
	const arquivo = dados.arquivos.find(a => a.id === arquivoId);		// Procura o arquivo pelo id
	const nomeLimpo = limparNome(nome);									// Nome sem espaços nas pontas
	if (!arquivo || nomeLimpo === "") return null;						// Não existe ou o nome é vazio: não atualiza nada
	arquivo.nome = nomeLimpo;											// Troca o nome
	arquivo.atualizadoEm = new Date().toISOString();					// Atualiza a data e hora de atualização
	salvar(dados);														// Grava
	return arquivo;														// Devolve a ficha
}

// Função que muda um arquivo de pasta (novaPastaId null: direto no planeta); devolve null se o arquivo não existir ou se o destino não existir ou for de outro planeta
function moverArquivo(arquivoId, novaPastaId) {
	const dados = carregar();											// Tudo o que está salvo
	const arquivo = dados.arquivos.find(a => a.id === arquivoId);		// O arquivo que vai mudar de lugar
	if (!arquivo) return null;											// Não existe: não move nada
	if (novaPastaId && !dados.pastas.some(p => p.id === novaPastaId && p.planetaId === arquivo.planetaId)) return null;	// Destino que não existe ou é de outro planeta
	const destino = novaPastaId || null;								// Id da pasta de destino (ou null)
	if ((arquivo.pastaId || null) === destino) return arquivo;			// Já está lá: nada a fazer
	arquivo.pastaId = destino;											// Muda de lugar
	arquivo.atualizadoEm = new Date().toISOString();					// Atualiza a data e hora de atualização (é ela que leva a mudança para outros aparelhos no backup)
	salvar(dados);														// Grava
	return arquivo;														// Devolve a ficha
}

// Função para deletar a ficha de um arquivo, salvando no localStorage (quem chama apaga também o conteúdo, com apagarConteudo do arquivos.js)
function deletarArquivo(arquivoId) {
	const dados = carregar();											// Tudo o que está salvo
	dados.arquivos = dados.arquivos.filter(a => a.id !== arquivoId);	// Apaga a ficha
	salvar(dados);														// Grava

	return true;														// Deu certo
}

/* ---------- Apagar com "Desfazer" ---------- */
// Antes de apagar uma anotação, uma nota, uma pasta ou um arquivo, uma cópia do que vai embora é guardada (quem guarda e mostra o aviso "Desfazer" é o desfazer.js); desfazer é devolver a cópia aos dados
// O conteúdo dos arquivos (no IndexedDB) continua lá enquanto o aviso está à mostra: os ids deles ficam "em espera" numa gaveta à parte, que a faxina do arquivos.js respeita (até em outra aba)
const CHAVE_ARQUIVOS_EM_ESPERA = "anotaverso-arquivos-em-espera";	// Nome da gaveta no localStorage: { id do arquivo: quando ele foi apagado }
const VALIDADE_DA_ESPERA = 24 * 60 * 60 * 1000;	// Depois de 1 dia a espera deixa de valer (a aba do aviso pode ter sido fechada sem avisar)

// Função que copia tudo o que vai embora ao apagar um item ("tipo" é "planeta", "nota", "pasta" ou "arquivo"): devolve uma lista de { lista, posicao, item }, em que lista é o nome da lista dos dados ("notas", por exemplo) e posicao, o lugar do item nela; lista vazia se o item não existe
function copiarAntesDeApagar(tipo, id) {
	const dados = carregar();											// Tudo o que está salvo
	const pastas = tipo === "pasta" ? idsDaPastaEDescendentes(dados, id) : new Set();	// A pasta e as pastas de dentro dela (só ao apagar uma pasta)
	const doPlaneta = item => tipo === "planeta" && item.planetaId === id;	// Está dentro do planeta que vai embora?
	const vaiEmbora = {													// Para cada lista dos dados, quem vai embora
		planetas: p => tipo === "planeta" && p.id === id,				// O próprio planeta
		pastas: p => doPlaneta(p) || pastas.has(p.id),					// As pastas do planeta, ou a pasta e as de dentro dela
		notas: n => doPlaneta(n) || pastas.has(n.pastaId) || (tipo === "nota" && n.id === id),	// As notas do planeta ou das pastas, ou a própria nota
		arquivos: a => doPlaneta(a) || pastas.has(a.pastaId) || (tipo === "arquivo" && a.id === id)	// Os arquivos do planeta ou das pastas, ou o próprio arquivo
	};
	const copia = [];													// O que vai embora
	Object.keys(vaiEmbora).forEach(function (lista) {					// Para cada lista
		dados[lista].forEach(function (item, posicao) {					// Para cada item dela
			if (vaiEmbora[lista](item)) copia.push({ lista, posicao, item });	// Vai embora: entra na cópia, com o lugar onde estava
		});
	});
	return copia;														// Cópia pronta
}

// Função que apaga um item pelo tipo ("planeta", "nota", "pasta" ou "arquivo"), com tudo o que há dentro dele
function apagarItem(tipo, id) {
	const funcoes = { planeta: deletarPlaneta, nota: deletarNota, pasta: deletarPasta, arquivo: deletarArquivo };	// A função de cada tipo
	return funcoes[tipo](id);											// Apaga e grava
}

// Função que devolve aos dados a cópia feita pelo copiarAntesDeApagar, cada item no lugar onde estava, salvando no localStorage; devolve false (sem mudar nada) se o lugar onde ela ficava não existe mais (o sistema ou a anotação foram apagados em outra aba)
function devolverApagado(copia) {
	const dados = carregar();											// Tudo o que está salvo agora
	const planeta = copia.find(c => c.lista === "planetas");			// O planeta da cópia (ou undefined, se foi apagado só algo de dentro dele)
	const temLugar = planeta ? dados.sistemas.some(s => s.id === planeta.item.sistemaId) : copia.every(c => dados.planetas.some(p => p.id === c.item.planetaId));	// O sistema do planeta, ou o planeta dos itens, ainda existe?
	if (copia.length === 0 || !temLugar) return false;					// Não há para onde voltar
	copia.forEach(function (c) {										// Para cada item (os de uma mesma lista vêm em ordem de posição)
		if (dados[c.lista].some(x => x.id === c.item.id)) return;		// Já voltou de outro jeito (por um backup importado em outra aba, por exemplo): não repete
		dados[c.lista].splice(Math.min(c.posicao, dados[c.lista].length), 0, c.item);	// Volta para o lugar onde estava
	});
	numerarVagas(dados);												// Se outro planeta ocupou a vaga dele enquanto isso, cada um fica com a sua
	repararPastasENotas(dados);											// Se a pasta onde ele ficava foi apagada enquanto isso, ele volta para dentro do planeta
	salvar(dados);														// Grava tudo de uma vez

	return true;														// Deu certo
}

// Função que lê os arquivos em espera ({ id: quando }), sem os que passaram da validade
function lerArquivosEmEspera() {
	// O texto salvo pode estar quebrado ou o localStorage pode estar bloqueado
	try {
		const salvos = Object.entries(JSON.parse(localStorage.getItem(CHAVE_ARQUIVOS_EM_ESPERA) || "{}") || {});	// Pares [id, quando]
		return Object.fromEntries(salvos.filter(par => Math.abs(Date.now() - par[1]) < VALIDADE_DA_ESPERA));	// Só os que ainda valem
	} catch (erro) {
		return {};														// Não deu para ler: nenhum em espera
	}
}

// Função que grava a lista de arquivos em espera (sem nenhum, a gaveta some)
function gravarArquivosEmEspera(espera) {
	if (Object.keys(espera).length === 0) localStorage.removeItem(CHAVE_ARQUIVOS_EM_ESPERA);	// Nenhum: joga a gaveta fora
	else localStorage.setItem(CHAVE_ARQUIVOS_EM_ESPERA, JSON.stringify(espera));	// Grava
}

// Função que põe arquivos em espera: o conteúdo deles não é apagado enquanto dá para desfazer (lança erro se o localStorage recusar a gravação)
function porArquivosEmEspera(ids) {
	if (ids.length === 0) return;										// Nada a fazer
	const espera = lerArquivosEmEspera();								// Os que já estão
	ids.forEach(id => { espera[id] = Date.now(); });					// Entram os novos, com a hora de agora
	gravarArquivosEmEspera(espera);										// Grava
}

// Função que tira arquivos da espera (o aviso fechou ou tudo foi desfeito); nunca lança erro
function tirarArquivosDaEspera(ids) {
	if (ids.length === 0) return;										// Nada a fazer
	const espera = lerArquivosEmEspera();								// Os que estão
	ids.forEach(id => { delete espera[id]; });							// Saem
	// O localStorage pode recusar a gravação
	try {
		gravarArquivosEmEspera(espera);									// Grava
	} catch (erro) {
		// Nada a fazer: a espera acaba sozinha quando passa da validade
	}
}

/* ---------- Anotações abertas por último (Recentes) ---------- */
// A lista fica só neste aparelho, numa gaveta separada: não entra no backup e não faz a tela do Universo se recarregar
const CHAVE_RECENTES = "anotaverso-recentes";	// Nome da gaveta no localStorage
const MAXIMO_DE_RECENTES = 10;					// Quantas anotações a lista guarda

// Função que devolve os ids das anotações abertas por último, da mais recente para a mais antiga (lista vazia se não houver ou se estiver ilegível)
function lerRecentes() {
	// O armazenamento pode estar bloqueado ou o texto pode estar estragado, por isso o try
	try {
		const lista = JSON.parse(localStorage.getItem(CHAVE_RECENTES) || "[]");	// Lê a lista guardada
		return Array.isArray(lista) ? lista.filter(id => typeof id === "string") : [];	// Só os ids em texto
	} catch (erro) {
		return [];														// Sem lista legível: nenhuma recente
	}
}

// Função que põe a anotação recebida no começo da lista de recentes (sem repetir e sem passar do máximo)
function lembrarRecente(planetaId) {
	const lista = [planetaId].concat(lerRecentes().filter(id => id !== planetaId)).slice(0, MAXIMO_DE_RECENTES);	// Ela primeiro, depois as outras
	// O armazenamento pode recusar a gravação (cheio ou bloqueado): a lista de recentes não é essencial, então o erro é ignorado
	try {
		localStorage.setItem(CHAVE_RECENTES, JSON.stringify(lista));	// Guarda a lista
	} catch (erro) {
		// Sem gravar: a lista fica como estava
	}
}
