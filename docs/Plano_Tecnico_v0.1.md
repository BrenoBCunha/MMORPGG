# Planejamento técnico — Primeira versão jogável do MMORPG

**Versão:** 0.1 | **Data:** 20 de dezembro de 2026  
**Documento complementar:** `GDD_v0.1.md`

## 1. Objetivo e restrição central

Entregar o primeiro RPG 3D isométrico em navegador, com visual low poly, movimento, exploração, tab target, progressão e salvamento local. O cliente será compilado em arquivos estáticos e poderá ser hospedado pelo GitHub Pages.

O GitHub Pages distribui HTML, CSS, JavaScript e recursos estáticos; não executa um servidor persistente de jogo nem um banco de dados central. O protótipo não será multiplayer. A separação entre simulação, apresentação e armazenamento reduzirá o retrabalho quando houver uma infraestrutura autoritativa externa.

## 2. Stack proposta

| Tecnologia | Uso e motivo |
|---|---|
| TypeScript | Lógica modular, contratos e verificação estática |
| Three.js | Cena 3D, WebGL, câmera ortográfica, luzes, materiais, carregamento GLB e raycasting |
| HTML/CSS | HUD e menus acessíveis, fora da malha 3D |
| Vite | Servidor de desenvolvimento e geração estática do diretório dist |
| JSON | Dados de regiões, criaturas, itens futuros, habilidades e configuração |
| GLB/glTF | Modelos tridimensionais reutilizáveis; inicialmente geometria procedural quando mais simples |
| PNG | Texturas artísticas originais de 16, 32, 64, 128 ou 256 pixels por dimensão |
| localStorage | Único slot de salvamento local versionado; inválidos são tratados sem travar |
| Vitest ou equivalente | Testes unitários da simulação, progressão e serialização |
| Git + GitHub + GitHub Actions | Histórico, revisão, teste, build e publicação do cliente |

Fixar versões de dependências e registrar `package-lock.json`. O ChatGPT pode desenvolver e testar os arquivos; não será preciso instalar uma engine de desktop só para o protótipo. Acessos ao repositório e publicação dependerão da autorização e ferramentas disponíveis.

**Escolha deliberada:** não introduzir React, framework de física grande, ECS complexo, Java/Spring Boot ou banco remoto nesta versão. São alternativas futuras, não requisitos técnicos para a primeira entrega. Caso o backend futuro use Java, o contrato de mensagens ficará independente da linguagem.

## 3. Arquitetura evolutiva

### v0.1 — simulação local

```mermaid
flowchart TD
    IN[Entrada WASD / Tab / mouse] --> C[Camada de comandos]
    UI[HUD HTML/CSS] --> C
    C --> G[GameSession / WorldSimulation]
    G --> S[Estado: entidades, combate, XP]
    S --> R[WorldRenderer / Three.js]
    S --> UI
    S --> P[SaveRepository: localStorage]
    D[Dados JSON: regiões e criaturas] --> G
    A[Modelos GLB e texturas] --> R
```

A simulação conhece posições, colisões, regras e estados, mas não depende de objetos Three.js ou HTML. Renderização e HUD consultam snapshots; entram comandos em vez de alterar diretamente vida, XP ou posição. Identificadores de entidades são estáveis em cada sessão.

### Evolução multiplayer

```mermaid
flowchart LR
    A[Cliente no GitHub Pages] -->|Comandos de entrada via WSS| B[Servidor autoritativo externo]
    B -->|Snapshots e eventos| A
    B --> D[(Banco de dados)]
    C[Cliente 2] -->|Comandos| B
    B -->|Snapshots| C
```

O futuro servidor valida movimento, velocidade, alvos, alcance, cooldowns, recompensas, ações e propriedade de itens; controla ticks, NPCs e persistência. O cliente não é confiável. GitHub Pages poderá continuar hospedando o frontend; nunca colocar credenciais ou chaves privadas no bundle ou Git. Não usar GitHub Actions/repositório como substituto de servidor contínuo ou banco de estado.

Possíveis implementações futuras: serviço persistente com TypeScript/Node.js e WebSocket ou Java com Spring Boot e transporte compatível. Escolher após prova de conexão WSS, latência, reconexão e capacidade com dois clientes, e após decisão explícita sobre hospedagem externa. O transporte não será implementado na v0.1.

## 4. Organização do repositório

Estrutura inicial recomendada, não todos os arquivos de uma só vez:

```text
project/
├── docs/
│   ├── GDD_v0.1.md
│   └── Plano_Tecnico_v0.1.md
├── public/
│   ├── assets/
│   │   ├── models/
│   │   ├── textures/
│   │   └── manifest.json
│   └── data/
│       ├── regions/vale-alvorecer.json
│       ├── creatures.json
│       ├── skills.json
│       └── progression.json
├── src/
│   ├── main.ts
│   ├── app/               # inicialização e controle de sessão
│   ├── core/              # estado, comandos, relógio, tipos
│   ├── simulation/        # movimento, colisão, combate, AI, XP
│   ├── world/             # carregamento e ligação de regiões
│   ├── rendering/         # cena, malhas, câmera, animação
│   ├── input/             # teclado, mouse e seleção
│   ├── ui/                # HUD e menus
│   └── persistence/       # SaveRepository, validação e versão
├── tests/
├── scripts/               # validação de assets e dados
├── .github/workflows/     # CI e deploy (a configurar)
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── README.md
└── .gitignore
```

Não commitar `node_modules`, segredos ou dados privados. O histórico inclui código e recursos originais usados pelo jogo; o build `dist/` é artefato de publicação. Licença do projeto e política de contribuição serão decididas pelo autor.

## 5. Núcleo técnico

### Estado e comandos

Tipos propostos (esquema conceitual, não código final):

```ts
type EntityId = string;
type Vec3 = { x: number; y: number; z: number };
type Command =
  | { type: 'move'; direction: { x: number; z: number } }
  | { type: 'moveTo'; destination: { x: number; z: number } }
  | { type: 'select'; targetId: EntityId | null }
  | { type: 'toggleAutoAttack' }
  | { type: 'useSkill'; skillId: string };
```

Entidades usarão composição simples: ID/tipo, posição, rotação, vida, atributos, collider, estado de AI e aparência. Definições de criaturas e habilidades são dados estáticos; as instâncias contêm vida atual, posição e estado. Não usar a própria mesh como fonte de verdade.

### Loop de jogo

- Renderizar com `requestAnimationFrame`; alvo de 60 quadros/s.
- Simular em passos fixos de 50 ms (20 Hz iniciais), com acumulador limitado e interpolação de posição visual. UI pode atualizar ao mudar o estado.
- Limitar passos de recuperação após aba em segundo plano; pausar no protótipo ao perder foco.
- Registrar eventos discretos: dano, morte, recompensa, levelUp, spawn e mudança de região.
- Ordenar operações de modo previsível (entrada → movimento/AI → colisão → combate → morte/recompensas → snapshot). Morte e recompensa têm proteção contra repetição.

### Mundo, movimento e colisão

Usar Y para altura; chão no plano XZ; unidade de referência 1 m. Normalizar movimento diagonal. Projetar controles na orientação da câmera. Começar com terreno predominantemente plano, inclinações simples, colisores AABB/círculos e obstáculos estáticos; impedir atravessar limites e paredes, usando subdivisão de deslocamento quando necessário. AI inicial usa perseguição local e retorno; não implementar navmesh até obstáculos complexos exigirem.

O explorador aceita clique esquerdo sobre o plano. A renderização converte as coordenadas do cursor em uma posição XZ por raycasting, e a simulação limita o destino à área navegável, caminha à velocidade configurada e encerra a ação exatamente no destino. WASD assume o controle e a perda de foco cancela a ação.

Na M2.1, as caixas estáticas usam retângulos no plano XZ, ampliados pelo raio do avatar para testar o deslocamento de seu centro. A simulação verifica o segmento inteiro de cada passo e permite deslizar ao longo da face quando há uma componente livre. O clique tenta primeiro o trajeto direto. Na M2.4 a simulação divide o terreno livre em retângulos conectados por passagens e usa A* para desviar dos obstáculos. Isso evita comparar todas as quinas da floresta entre si. O cursor é projetado no plano XZ infinito. Para cliques bloqueados ou fora da região, a busca compara as projeções nas células alcançáveis pela distância ao clique original. A rota elimina desvios com o mesmo teste de segmento da movimentação.

O [campo de testes](../src/data/regions/campo-teste.json) é a referência executável do formato de região v1. O Vite importa uma região por vez. A origem é o centro de um quadrado de lado `2 × halfSize`. O campo `start` seleciona um dos pontos de `spawns`. As listas `objects` e `exits` descrevem caixas pelos centros X e Z, largura, profundidade e altura. As saídas ficam bloqueadas (`enabled: false`) e sinalizam sua proximidade em até duas unidades.

O carregador valida versão, IDs, dimensões, limites e espaço para o personagem em cada ponto de início. A simulação e o renderizador usam a mesma descrição. Referências a modelos, criaturas e transições entre regiões ficam para as respectivas etapas do roadmap.

### Renderização

- `OrthographicCamera`, acompanhando o jogador; câmera inicial a 45° de azimute e 35,3° de elevação; altura aparente e zoom controláveis via frustum.
- Criar recursos reutilizáveis e catalogados por ID; compartilhar geometrias, materiais e texturas.
- Definir `NearestFilter` para ampliação e testar `NearestMipmapNearestFilter` ou mipmaps mais suaves na redução. Marcar texturas de cor em sRGB.
- Validar largura e altura de todas as texturas artísticas, inclusive as embutidas em GLB, no máximo 256. Para modelos locais do World Forge, [[M2.7.3e-R3.1]] limita as texturas de Objetos a 256 px ao renderizar e admite experimentalmente até 2048 px em Rochas. Os bytes do GLB original são preservados para portabilidade. Mapas de sombra e framebuffer são recursos de renderização, não arte.
- Luz hemisférica + direcional; sombras moderadas e configuração para reduzir custo.
- Reutilizar objetos repetidos com `InstancedMesh` quando medição mostrar necessidade; limitar draw calls, descartar geometrias fora de uso e evitar alocações por frame.
- HUD em HTML, atualizada sem reconstruir toda a interface a cada quadro.

### Seleção e combate

- Clique usa raycast para transformar o objeto selecionado em ID de entidade.
- Tab percorre candidatos vivos, hostis e dentro do raio de seleção de 12 unidades, ordenados deterministicamente por distância e ID; ao repetir, avança na lista até voltar ao primeiro.
- Mostrar aro/realce e vida; limpar alvo inexistente, morto, fora da região ou além do alcance de seleção.
- Ataque ocorre apenas se distância ≤ 2,5 unidades, linha de visão/obstrução válida, cooldown encerrado e entidades vivas. Distância é medida na simulação, nunca pela posição interpolada visual.
- A AI usa estados idle/patrol, chase, attack, return, dead/respawn; limita perseguição e fica sem ataques em zona segura. Tratar obstáculos sem atravessar.
- Recompensas e XP apenas na transição vivo → derrotado. Aplicar XP excedente e permitir vários níveis se necessário.

### Salvamento local

Contrato de `SaveRepository`: carregar, salvar, apagar. Dados mínimos: versão de schema, região, posição segura, nível, XP, vida e moedas. Armazenar snapshot local em chave com namespace do projeto, sem contas ou dados pessoais.

Salvar ao subir de nível, conquistar recompensa, regressar ao refúgio e por solicitação do jogador; usar checkpoint de baixa frequência para movimento. Validar números, versão e posição ao ler, usar valores seguros em falha, informar problema e permitir reiniciar com confirmação. O estado dos inimigos é reconstruído ao entrar; explicar ao jogador. O save não é sincronizado entre dispositivos e pode ser editado pelo jogador; não migrar XP/moedas locais para economia online como dados confiáveis.

## 6. Roadmap executável

Cada marco termina em uma versão testável, com commit e critérios de aceite. Não há promessa de prazo ainda.

| Marco | Dependências | Entregável verificável |
|---|---|---|
| M0 — Fundação | GDD aprovado | Skeleton TypeScript/Vite, lint/typecheck conforme configuração, testes e build; documentação no Git |
| M1 — Explorador 3D | M0 | Terreno plano, personagem placeholder, câmera isométrica, WASD, movimento por clique e zoom; navegação sem queda |
| M2 — Região piloto | M1 | Dados JSON, colisões, vila, bosque e ruína; passagem bloqueada; primeiros modelos e texturas ≤256 |
| M2.7.0 — World Forge | [[M2.6.4-R3]] homologado | [[M2.7.0]] com duas entradas Vite, catálogo compartilhado e região jogável derivada do JSON |
| [[M2.7.1]] — Interface e edição de relevo | M2.7.0 aprovada | Editor com teste jogável isolado, importação, exportação e mapas quadrados de 8, 16, 32, 64, 128 (padrão) e 256 m. Câmeras superior e isométrica, pincéis de elevação e rebaixamento, escarpas automáticas, posicionamento e remoção de rampas, salvamento básico e infraestrutura de desfazer e refazer |
| [[M2.7.2]] — Materiais e relevo ampliado | M2.7.1 homologada | Pintura por célula, segmento de escarpa e rampa no JSON v1. Cotas experimentais de −6 a 18 m, patamares isolados e rampas de 3 m de desnível |
| [[M2.7.2-R1]] — Precisão de pintura | M2.7.2 parcialmente homologada | Solo e rampa por metro na projeção horizontal. Relevo em células de 4 m, escarpas por segmento e leitura do JSON v1 anterior |
| [[M2.7.2-R1.1]] — Transições naturais | Homologada integralmente | Suavização e irregularidade por mapa para solo e rampas |
| [[M2.7.2-R1.2]] — Pincel circular livre | Homologada integralmente | Disco livre com máscara de 25 cm e quadrado métrico para solo e rampas |
| [[M2.7.2-R2.1]] — Catálogo interno de materiais | Homologada | Paletas, seleção por superfície, escalas e persistência |
| [[M2.7.2-R2.2]] — Importação de texturas personalizadas | Homologada integralmente | Biblioteca local, portabilidade do JSON e 24 códigos adicionais |
| [[M2.7.2-R3.1]] — Contornos diagonais de relevo | Homologada integralmente | Escolha A/B por mapa e continuidade de materiais nas escarpas. Pincel circular de relevo permanece como proposta experimental |
| [[M2.7.2-R3.2a]] — Geometria e rampas paralelas | Parcialmente homologada | Aprovadas a ancoragem superior e as pistas paralelas |
| [[M2.7.2-R3.2a.1]] — Largura adaptativa das rampas | Parcialmente homologada | Largura adaptativa e geometria geral aprovadas; junções superiores corrigidas em [[M2.7.2-R3.2a.2]] |
| [[M2.7.2-R3.2a.2]] — Correção das junções entre rampas adaptativas e escarpas | Homologada com ressalvas | Materiais aprovados. Revisar topologia e seleção após editar o relevo |
| [[M2.7.2-R3.2b]] — Conexões automáticas perpendiculares | Homologada integralmente | Cantos internos e externos, acesso ao patamar de 8 × 8 m por quatro lados e pintura contínua |
| [[M2.7.2-R3.3]] — Rampas diagonais experimentais | Homologada integralmente | Relevo encerrado. Quatro sentidos no contorno B, prévia, largura adaptativa e navegação. Conexões mistas indisponíveis |
| [[M2.7.3a]] — Catálogo e sistema de implantação | Homologada | Catálogo compartilhado, edição contínua, navegação e três peças de Pinávia |
| [[M2.7.3b]] — Construções e estruturas | Homologada definitivamente | Oito estruturas, posicionamento contínuo e escala de 10% a 500% nas três categorias |
| [[M2.7.3c]] — Vegetação individual | Homologada | Doze espécies em cinco subcategorias, colisões por tronco, vegetação baixa livre, agrupamento por setores e demonstração de 64 m |
| [[M2.7.3d]] — Seleção múltipla e pincel de vegetação | Homologada | d.1 seleção por retângulo e exclusão coletiva · d.2 plantio e borracha por gesto |
| [[M2.7.3e]] — Objetos, decoração e manipulação coletiva | R2 homologada | e.1 catálogo ambiental de Pinávia · e.2 movimentação e duplicação atômicas |
| [[M2.7.3e-R3]] — Rochas | Implantação especial aprovada, homologação parcial | Rotação XYZ, ajuste vertical e colisão recortada à região |
| [[M2.7.3e-R3.1]] — Modelos 3D | Aguarda homologação | a · importação de GLB estático em Objetos e Rochas, b · biblioteca IndexedDB e pacote portátil com controle de licença |
| M2.7.3f — Integração e validação geral | Planejada | Após M2.7.3e |
| M3 — Tab target | M2 | Inimigos, seleção Tab/clique, realce, vida, alcance, cooldown e AI básica |
| M4 — Loop RPG | M3 | Combate completo, XP, nível, moedas, morte/retorno, respawn e HUD |
| M5 — Persistência | M4 | Menu, salvar/recarregar, validação do save e opção de reiniciar |
| M6 — Publicação v0.1 | M5 | Build estático, teste do subcaminho, melhorias de performance e publicação GitHub Pages autorizada |

**Registrado para depois da conclusão do protótipo do World Forge** (sem alterar a numeração das etapas acima):
1. Pipeline externo de Depth Impostors com oito orientações.
2. Laboratório de visibilidade comparando oclusão natural, X-Ray, Dither/Fade e sistema híbrido.

### Primeiro sprint (M0–M1)

- [x] Criar repositório ou escolher repositório existente com autorização.
- [x] Inserir estes dois documentos em `docs/` e registrar decisões.
- [x] Inicializar estrutura do frontend e dependências fixadas.
- [x] Fazer uma cena com terreno, luz, avatar placeholder e câmera.
- [x] Separar `GameSession` de `WorldRenderer` antes de crescer o código.
- [x] Ligar WASD, normalizar movimento diagonal, zoom e câmera seguindo o personagem.
- [x] Adicionar caminhada por clique com indicador de destino e prioridade de controle pelo teclado.
- [x] Garantir limites do terreno, redimensionamento da janela e foco do teclado.
- [x] Executar testes de posição e produção; registrar evidências.
- [ ] Publicar um preview estático de desenvolvimento apenas se o autor solicitar.

**Fim do sprint:** um personagem explorando um ambiente 3D isométrico, sem inventário, combate ou multiplayer. Esse é o primeiro incremento, não a v0.1 completa.


**Registro de M0–M1 (21/12/2026).** O campo provisório mede 32 × 32 unidades e usa um plano sem textura e um avatar geométrico original. A aplicação usa Three.js e Vite com dependências fixadas. O loop local segue os 20 Hz do plano, com interpolação de posição e acompanhamento suave da câmera. Os testes usam o executor nativo do Node.js. As URLs do build são relativas para permitir execução em um subdiretório.

- `npm ci`, sete testes unitários e o build com verificação de tipos executados com êxito.
- Build verificado no Chromium 158 headless com WebGL por SwiftShader, servido localmente em `/MMORPGG/`. A verificação cobriu a cena, WASD, o limite do terreno, o acompanhamento da câmera, zoom por roda e botões, redimensionamento e a mensagem exibida quando WebGL está indisponível. O teste de pausa simulou eventos de foco e visibilidade.
- O Vite emitiu aviso para o bundle JS de 539 kB minificado (135 kB com gzip). A medição de FPS em hardware representativo fica para a região piloto.

O autor confirmou o primeiro teste de jogabilidade e solicitou o movimento por clique em 21/12/2026.

- Após a inclusão do clique, os 13 testes unitários e o build passaram. O teste no Chromium 158 headless com SwiftShader verificou o destino no mundo, o aro visível, a chegada, o redirecionamento, o cancelamento por WASD e por perda de foco simulada, a projeção com zoom e redimensionamento, os controles de interface e os limites do terreno. A verificação anterior de WASD, câmera, zoom, foco e fallback WebGL também passou. O bundle JS passou a 542 kB minificado (136 kB com gzip), mantendo o aviso de tamanho do Vite.

### M2 — Região piloto

1. **M2.1.** Obstáculos simples, colisão com teclas e rota por clique. Implementada com caixas no campo de testes.
2. **M2.2.** Avatar humanoide GLB com escala ajustada, animações de repouso e corrida ligadas ao deslocamento da simulação e transição suave entre os clipes.
3. **M2.3.** Organizar os dados de uma região em JSON com limites, pontos de início, objetos e saídas. Carregar uma região de teste antes de expandir o cenário.
4. **M2.4.** Construir um pequeno recorte do refúgio, bosque e ruína com recursos originais low poly e texturas de até 256 × 256. Validar a navegação e a legibilidade antes de introduzir o combate.
5. **M2.5.1a.** Inventariar e selecionar arte ambiental em isolamento. Ver [[M2.5.1a]].
6. **M2.5.1b.** Simplificação reprovada artisticamente em [[M2.5.1b]]. Pré-renderização dos seis originais aprovada em [[M2.5.1b-Sprites]].
7. **M2.5.1c.1.** Integração inicial local em [[M2.5.1c.1]]. Planta provisória. A arquitetura híbrida segue experimental até o encerramento da M2.5.1c. A M2.5.1c.2 depende de aprovação.

**Construções e vegetação.** Timberstone aprovada em [[M2.5.7]], variante B em escala humana com PBR + AO na segunda UV, luz dinâmica e 80 px/m projetado. [[M2.5.8]] conserva essa referência na vila experimental, usa instâncias e testa um alvo de cor e profundidade compartilhado pelos pinheiros. LOD e vegetação 3D aguardam aprovação. Sem substituição do piloto.

**Registro da M2.1 (21/12/2026).** Os 19 testes unitários e o build passaram. No Chromium 158 headless com SwiftShader, o build estático em `/MMORPGG/` passou nos testes de colisão e deslizamento com WASD, desvio e chegada por clique, destino bloqueado, cancelamento pelo teclado e por perda de foco simulada, zoom e redimensionamento. O Vite manteve o aviso de tamanho do bundle JS, de aproximadamente 545 kB minificado e 137 kB com gzip.

**Avatares.** A biblioteca Quaternius fornece Idle e Run para os três rigs Mixamo. O seletor do HUD troca apenas a representação visual no grupo do renderizador, preservando posição, rotação e a fase dos clipes. A simulação continua responsável pelo movimento e pelas colisões. Ver [[PIPELINE_3D#Personagens Meshy]].

**Ferramenta de edição da M2.3.** O [conversor de planta PNG](Editar_Mapa.md) gera uma região v1 com blocos retangulares e valida os dados pelo mesmo carregador do jogo. Ele roda somente no servidor de desenvolvimento. Os 27 testes automatizados e o build passaram. No Chromium 158, foram verificadas a importação de uma planta editada, a rejeição de cor inválida, o bloqueio da saída e o aviso de início obstruído. O build em `/MMORPGG/` passou pelos testes de navegação, zoom, pausa e redimensionamento. O Vite sinalizou o arquivo JS principal de 602 kB minificado.

Critério de aceite da M2. O personagem pode explorar o recorte, contornar obstáculos e chegar aos pontos acessíveis usando os dois controles, com a região carregada a partir dos dados configuráveis.

## 7. Publicação no GitHub Pages

1. Criar/selecionar repositório e definir visibilidade; em conta gratuita, a disponibilidade de Pages depende das condições do plano. Para publicação pública, revisar código e recursos que ficarão acessíveis.
2. Ajustar `vite.config.ts`: para projeto em `https://<usuario>.github.io/<repositorio>/`, definir `base: '/<repositorio>/'` (ou configuração relativa cuidadosamente testada); para site raiz, `base: '/'`.
3. Referenciar ativos importados pelo build ou a partir de `import.meta.env.BASE_URL`; evitar caminhos absolutos como `/assets/...` que ignorem o subdiretório.
4. Em Settings → Pages, selecionar GitHub Actions. Criar workflow adequado ao ambiente que rode `npm ci`, testes/typecheck e `npm run build`, faça upload do `dist` e publique com as permissões mínimas de Pages.
5. Verificar a URL fornecida pelo GitHub: carregamento inicial, modelos, texturas, recarregamento e console. Não assumir que um preview local prova o deploy.
6. Marcar a versão com tag `v0.1.0`, manter notas de versão e commits pequenos. Fazer correções em branch e integrar após validação.

Nenhum repositório, serviço externo, conta de jogador ou publicação é criado por este documento. A etapa de implementação dependerá da autorização e do acesso ao GitHub.

## 8. Matriz de testes e aceite

| ID | Ação | Resultado esperado |
|---|---|---|
| T01 | Abrir link compilado em Chrome/Firefox desktop | Cena, UI e assets carregam, sem erros bloqueantes |
| T02 | Andar com WASD e duas teclas juntas | Direção coerente; velocidade diagonal não aumenta |
| T03 | Andar contra parede, limites e árvores | Não passa pelos obstáculos; não cai do mundo |
| T04 | Alterar zoom e janela | Câmera acompanha, HUD continua legível |
| T05 | Verificar tamanhos de texturas | Todas as texturas artísticas têm largura e altura ≤256 |
| T06 | Percorrer Tab e clicar em hostis | Seleção previsível, feedback e vida corretos |
| T07 | Atacar fora de alcance, atrás de obstáculo ou em cooldown | Ataque rejeitado e nenhuma recompensa gerada |
| T08 | Derrotar inimigo, repetir comando no mesmo tick | Recompensa computada uma vez; respawn ocorre conforme configuração |
| T09 | Receber XP que excede mais de um nível | Nível, XP restante e atributos corretos |
| T10 | Inimigo persegue longe ou jogador entra no refúgio | Retorno e zona segura funcionam |
| T11 | Morrer e reaparecer | Ações bloqueadas até retorno seguro; vida restaurada |
| T12 | Salvar, fechar/recarregar o navegador | Dados locais válidos são recuperados |
| T13 | Inserir save inválido ou de versão desconhecida | Mensagem clara e recuperação sem falha fatal |
| T14 | Abrir jogo no subcaminho do GitHub Pages | JSON, GLB, PNG e JS carregam sem 404 |
| T15 | Explorar e combater por cinco minutos | Sem crescimento contínuo de entidades indevidas, sem erros bloqueantes |
| T16 | Jogador visita ruína e ganha um nível | Ciclo de exploração e progressão comprovado |
| T17 | Clicar no chão, escolher outro destino e usar WASD; repetir com zoom e janela alterados | Chegada precisa, redirecionamento, cancelamento e projeção correta; cliques fora da região levam à borda alcançável |
| T18 | Andar contra a parede, clicar atrás dela e depois em cima da caixa | WASD para ou desliza no contato; o clique contorna a parede ou aproxima o avatar até a face alcançável mais próxima |

Automatizar T07–T09, T13 e contratos de movimento/dados; demais podem ter verificações manuais e/ou testes de navegador. Medir performance sem confundir FPS instantâneo com experiência real.

### Metas de desempenho para investigação

Metas propostas, ainda não medidas: 60 FPS em 1080p desktop representativo (incluindo o computador do autor); 30 FPS como piso a investigar em máquina de entrada. Registrar hardware, navegador, resolução, 1% low ou percentil 95 de frame time, memória, tamanho do build e draw calls. Meta de download inicial ≤10 MB para a região piloto, revisável após medir. Testar ao menos 5 min em refúgio, bosque e combate; reduzir sombras, resolução interna e repetição geométrica caso necessário. Não prometer números até testar.

## 9. Depois da primeira versão

| Gate | Objetivo |
|---|---|
| v0.2 | Refinar conteúdo da região, equipamentos simples, NPCs e missões; definir contrato de rede |
| v0.3 | Prova multiplayer autoritativa para 2 jogadores com servidor escolhido, entrada/saída, snapshots e latência medida |
| v0.4 | Persistência central, autenticação e 2–5 jogadores, validação de ações hostis e reconexão |
| v0.5 | Segunda região conectada, streaming, testes de carga e conteúdo/social inicial |
| Expansão | Economia, comércio, grupos, guildas, PvE avançado, operação e segurança |

Os números de versões são um roteiro inicial, não cronograma de entrega. Se o projeto continuar restrito exclusivamente a GitHub Pages, a etapa MMO real não é realizável com servidor autoritativo persistente. Manteremos o RPG individual até decidir uma infraestrutura compatível.

## 10. Riscos e controle

| Risco | Controle |
|---|---|
| Escopo enorme | Uma região e dois ataques; não iniciar continente ou centenas de itens |
| Retrabalho multiplayer | Simulação desacoplada de Three.js e contratos de comandos/snapshots |
| Limitação do host | GitHub Pages só cliente; decisão de servidor externo antes da prova MMO |
| Arte inconsistente | Fichas, catálogo, tamanho de textura validado e paleta regional |
| Desempenho | Perfil desde o primeiro sprint, geometria compartilhada, recursos descartados |
| Progressão desbalanceada | Curva configurável, testes rápidos e medição de tempo por nível |
| Trapaças futuras | Servidor será fonte da verdade; local save não é confiável no online |
| Código gerado difícil de manter | Módulos pequenos, testes, documentação atualizada, commits e revisão antes de adicionar sistemas |

## Referências técnicas

- [GitHub Docs — Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site): publicação estática e ausência de execução de linguagens no servidor.
- [Vite — Deploying a Static Site](https://vite.dev/guide/static-deploy.html#github-pages): base do projeto e fluxo com GitHub Actions.
- [Three.js — OrthographicCamera](https://threejs.org/docs/pages/OrthographicCamera.html): projeção ortográfica.
- [Three.js — Textures](https://threejs.org/manual/pages/textures.html): modos de filtragem e mipmaps.

Documentos consultados em 20/12/2026. Decisões de arquitetura e metas de protótipo são propostas originais deste projeto.

### M2.4 em andamento · 23/12/2026

O [piloto experimental](Editar_Mapa.md) usa uma grade opcional terrain com linhas de norte para sul e cores por vértice. Os códigos ponto, g, f e r representam chão padrão, gramado, bosque e estrada. Os obstáculos têm categoria opcional kind. A prévia local usa sessionStorage e preserva o campo ativo. O primeiro teste cobre a rota para a ruína e os bloqueios de água e casa. A próxima etapa proposta é associar modelos GLB a categorias e posições, mantendo as colisões independentes da malha visual.

### M2.4 · 24/12/2026

O Vale de 64 × 64 inicia por padrão. O campo anterior usa `?mapa=campo`. O carregador reutiliza cada GLB por URL e seleciona peças por variante. Casas, árvores e rochas mantêm volumes retangulares aproximados para colisões e cliques, inclusive durante o carregamento. Consulte os [créditos](Creditos.md).

### M2.4 · Pinávia · 26/12/2026

Pinávia substitui o Vale no carregamento padrão. A simulação usa os volumes do JSON e os troncos gerados com semente fixa. A folhagem usa instâncias por setor, com teste alfa também nas sombras. Uma máscara técnica de oclusão no solo usa oito amostras por unidade, calculadas no carregamento. Prevalece o contato mais forte em cada amostra. O renderizador prolonga terreno, vegetação, vias e água conforme `forest.borderWidth`, independentemente do limite usado na navegação. A planta posiciona seis barris com colisão fora das fachadas. A cobertura repete a faixa do atlas na escala da superfície inclinada, com alvo de 24 texels por unidade. Ver [[PIPELINE_3D]]. Um plano de corte por estrutura preserva a base, as sombras e as colisões. As copas usam transparência pontilhada conforme sua posição em relação ao anão. Consulte [[Editar_Mapa]] e [[Creditos]].

Os nove modelos ambientais CC0 selecionados passam a integrar o build padrão. A rocha de Rob permanece opcional, exclusivamente no servidor de desenvolvimento, conforme [[Creditos]].

### M2.5.9 · Experimentos locais de arte

Direção PSX aprimorada aprovada no [[GDD_v0.1]]. [[M2.5.9]] compara árvores 3D, LOD, impostores com profundidade e uma biblioteca de módulos sem substituir o caminho de renderização padrão. A grade da cena, a densidade da captura das árvores e a resolução UV são controles independentes. Não incorporar os mapas experimentais acima de 256² ao piloto. Ver [[PIPELINE_3D]].

### M2.5.9r · Ensaio de Pinávia

[[M2.5.9-Revisao]] usa a mesma profundidade das capturas em 80 px/m e separa a projeção solar da câmera. Instâncias por módulo, biblioteca métrica e três alternativas exclusivas de sombra ficam isoladas do cliente. Reprodução em [[PIPELINE_3D]].

### M2.5.11 · Pinávia padrão

`src/data/regions/village.js` deriva a região do terreno base, da planta e das implantações. A navegação usa as posições finais dos troncos após a abertura dos corredores. `GameSession` mantém comandos, rotas e passo fixo. `WorldRenderer` delega terreno e impostores a `village-ground.js` e `pinavia.js`. `ui/minimap.js` desenha a planta e encaminha destinos à sessão. A simulação não depende de WebGL.

Configuração aprovada no [[GDD_v0.1]]. Conferir as 11 rotas, colisões, oclusão, AO, recorte solar e tempos de quadro pelo procedimento em [[PIPELINE_3D]]. Recursos finais publicados conforme [[Creditos]].

### M2.6.1 · Relevo experimental

[[M2.6.1]] descreve a referência anterior. [[M2.6.1-R]] documenta as cotas locais, restrições de inclinação e o leito triangulado com correnteza experimental, apenas no laboratório.
