# Game Design Document — Projeto MMORPG

**Versão do documento:** 0.1  
**Estado:** pré-produção | **Data:** 20 de dezembro de 2026  
**Nome do jogo:** ainda não definido

> Documento vivo. As escolhas do autor estão identificadas como decisões confirmadas; números, nomes de lugares, controles e mecânicas detalhadas são propostas iniciais, sujeitas a teste.

## 1. Visão do jogo

Um MMORPG original de fantasia medieval clássica, em 3D com câmera isométrica, no qual o jogador constrói sua trajetória em um mundo aberto composto de regiões com identidade, ecossistemas, povos, perigos e histórias próprios. A aventura não termina ao atingir um nível específico: a progressão contínua e a descoberta de lugares são razões para voltar ao mundo.

**Experiência desejada:** sair de um vilarejo, escolher o próprio destino, explorar caminhos, encontrar criaturas e ruínas, voltar com recursos e tornar-se mais capaz de enfrentar regiões desconhecidas.

### Decisões confirmadas

| Aspecto | Diretriz |
|---|---|
| Plataforma | Navegador de computador; distribuição do cliente pelo GitHub Pages |
| Gênero final | MMORPG 3D de fantasia medieval clássica |
| Perspectiva | Isométrica |
| Combate | Seleção de alvos (tab target) |
| Visual | Fantasia medieval clássica em PSX aprimorada, proporções naturais e texturas pixeladas |
| Texturas | Máximo de 256 × 256 pixels por textura artística, inclusive atlas; usar mais de um arquivo se necessário |
| Mundo | Aberto, dividido em regiões |
| Inspirações | Tibia: progressão de longo prazo; World of Warcraft: riqueza do mundo e exploração |
| Produção | ChatGPT para design, código, testes, documentação e criação de recursos originais; GitHub para versionamento e hospedagem do cliente |

### Pilares do design

1. **Progressão contínua.** O tempo investido deve gerar avanços visíveis; não depender exclusivamente de atingir um nível máximo.
2. **Exploração recompensadora.** Caminhos alternativos, pontos de interesse, inimigos característicos e histórias ambientais devem dar motivo para sair da rota óbvia.
3. **Identidade regional.** Cada região tem silhueta, materiais, paleta, habitantes, fauna, grau de perigo e narrativa próprios.
4. **Combate legível.** Escolher um alvo, avaliar risco, posicionar-se e administrar intervalos de habilidades. A câmera e a interface não devem atrapalhar.
5. **Mundo social persistente (objetivo futuro).** Jogadores compartilham regiões e podem cooperar, comerciar e construir reputação.

As referências são conceituais, não modelos para cópia. Nomes, personagens, geografia, histórias, interface, imagens, músicas e demais recursos serão próprios.

## 2. Ciclo de jogo

```mermaid
flowchart LR
    A[Escolher destino] --> B[Explorar região]
    B --> C[Encontrar desafios]
    C --> D[Combater ou descobrir]
    D --> E[Receber XP e recursos]
    E --> F[Evoluir personagem]
    F --> A
```

- **Ciclo curto (segundos/minutos):** mover, selecionar alvo, aproximar, atacar, evitar morrer, receber recompensa.
- **Ciclo de sessão:** explorar um caminho, enfrentar inimigos, visitar um ponto de interesse, regressar ao local seguro.
- **Ciclo de longo prazo:** descobrir novas regiões, especializar-se, obter equipamentos, dominar desafios e interagir com outros jogadores.

A primeira versão precisa demonstrar o ciclo curto completo e uma pequena exploração recompensadora; os demais ciclos serão ampliados depois.

## 3. Mundo aberto regional

O mundo deve parecer contínuo ao jogador, porém seu conteúdo será organizado em arquivos de região independentes, conectados por caminhos físicos, pontes e passagens. Quando possível, a transição ocorrerá sem tela de carregamento longa.

### Região piloto — Pinávia

A aldeia de 128 × 128 unidades é a região piloto. O sentinela começa junto à torre de vigia. O anão inicia selecionado em Pinávia. O seletor permite comparar humano e elfo na mesma cena. As três passagens permanecem bloqueadas. A taiga de Pinávia tem bosques densos de pinheiros, clareiras, grama e arbustos. Estruturas em primeiro plano ocultam a parte superior quando encobrem o personagem. As copas que interferem na visão perdem opacidade. Pedras, barris e cercas baixas permanecem visíveis. Luz lateral, sombras suaves de contato e galhos em camadas separam as silhuetas dos pinheiros. A mata, as estradas e o rio continuam além da área jogável, com cercas de madeira nas passagens fechadas. As telhas mantêm densidade visual semelhante entre construções de tamanhos diferentes.

### Proposta anterior — Vale do Alvorecer

Proposta de uma região autoral com aproximadamente 128 × 128 unidades de mundo (1 unidade ≈ 1 metro de referência), com caminhos que possam ser percorridos a pé. O tamanho será revisto com testes de câmera.

| Lugar | Função | Conteúdo da v0.1 |
|---|---|---|
| Refúgio do Vale | Ponto seguro, orientação e nascimento | Casas, poço, praça, NPC informativo simples |
| Bosque do Vale | Primeira área perigosa | Árvores, pedras, trilhas e criaturas hostis |
| Ruína da Vigília | Ponto de interesse | Arco e muros antigos; um inimigo mais resistente |
| Caminho do Norte | Indicar a continuidade do mundo | Saída bloqueada com indicação de região futura |

Topologia proposta:

```mermaid
flowchart TD
    V[Refúgio do Vale] --- B[Bosque do Vale]
    V --- E[Estrada principal]
    B --- R[Ruína da Vigília]
    E --- R
    E --- N[Caminho do Norte: expansão futura]
```

### Ficha para regiões futuras

Cada região será especificada antes da implementação:

- ID estável, nome, coordenadas, limites, conexões e pontos de entrada.
- Bioma, paleta, materiais, altitude, clima e silhuetas marcantes.
- Três ou mais pontos de interesse, caminhos principal e alternativo, zonas seguras.
- Fauna, habitantes, ecologia, ameaças, níveis de perigo e recompensas.
- História local, pequenas descobertas e relações com outras regiões.
- Regras de nascimento de criaturas, colisões, navegação e desempenho.

Exemplos de direções futuras, sem compromisso de produção: costa mercante, floresta antiga, pântano, planaltos montanhosos, deserto e cidades muradas. Não gerar um continente inteiro antes de validar a região piloto.

## 4. Personagem e progressão

### Princípios

- Não definir teto rígido de nível no design de longo prazo. A implementação terá limites técnicos seguros e curva configurável.
- Ganhos iniciais frequentes para ensinar a jogar; níveis altos exigirão mais investimento, sem disparar de forma exponencial sem controle.
- Aumentos de poder devem ser graduais. Novos equipamentos, habilidades, conhecimento do mundo e especializações também oferecem progresso horizontal.
- Evitar transformar regiões antigas em conteúdo totalmente inútil. No futuro considerar coleta, reputação, objetivos opcionais e itens especializados.

### Protótipo de personagem

Um único aventureiro, sem seleção de raça ou classe, que começa no nível 1. Atributos iniciais propostos:

| Atributo | Valor inicial / comportamento |
|---|---|
| Vida máxima | 100 |
| Vida atual | 100 |
| Nível | 1 |
| XP no nível | 0 |
| Ataque | 12 |
| Defesa | 2 |
| Velocidade de movimento | 4 unidades/s |
| Alcance de ataque corpo a corpo | 2,5 unidades |
| Moedas | 0 |

Esses valores servem ao teste da v0.1, não ao balanceamento definitivo.

### Curva experimental

XP necessária **para avançar do nível L ao próximo**: `100 + 25 × (L − 1)`.

| Nível atual | XP para o próximo nível | XP total acumulada para chegar ao nível atual |
|---:|---:|---:|
| 1 | 100 | 0 |
| 2 | 125 | 100 |
| 5 | 200 | 550 |
| 10 | 325 | 1.800 |
| 20 | 575 | 6.175 |

Usar números inteiros, permitir múltiplos avanços com XP excedente e verificar limites numéricos. A curva é simples apenas para testar o sistema; métricas de tempo por nível e variedade de inimigos orientarão futuras curvas. Na v0.1, a cada nível: +5 de vida máxima, +1 ataque; curar ao subir de nível (regra provisória).

Futuramente: habilidades por uso, árvores de especialização, progressão de profissões, equipamentos e conquistas. Não são requisitos da primeira versão.

## 5. Combate — tab target

O jogador seleciona uma criatura hostil e utiliza ações dirigidas a ela. Não precisa mirar manualmente a arma. O alvo continua selecionado enquanto válido.

### Controles propostos para desktop

| Entrada | Ação |
|---|---|
| WASD | Movimento relativo à câmera, inclusive diagonal normalizada |
| Clique esquerdo no chão | Caminhar até o destino indicado por um aro temporário |
| Tab | Alternar inimigos vivos elegíveis em alcance de seleção |
| Clique esquerdo no inimigo | Selecionar alvo diretamente |
| 1 | Iniciar/parar ataque básico automático |
| 2 | Executar golpe especial com tempo de recarga |
| Esc | Limpar alvo / abrir menu quando não houver alvo |
| Roda do mouse | Aproximar/afastar a câmera dentro dos limites |

O movimento por clique foi aprovado para implementação no explorador 3D em 21/12/2026. Cliques em áreas inacessíveis ou fora do mapa aproximam o personagem até o ponto alcançável mais próximo. Um novo clique substitui o destino. O movimento por WASD assume o controle, e perder o foco cancela a caminhada automática. A seleção de inimigos terá prioridade sobre o movimento por clique quando o combate for implementado. Habilidades adicionais e remapeamento poderão ser avaliados depois.

### Fluxo de combate

1. Selecionar um inimigo elegível; destacar alvo e exibir vida.
2. Jogador entra no alcance; inicia ataque básico ou aciona habilidade.
3. Simulação valida alvo vivo, distância, linha de visão simplificada, zona permitida e tempo de recarga.
4. Calcular dano, aplicar vida e feedback visual. O inimigo reage, persegue e ataca dentro de sua área.
5. Ao chegar a zero de vida, marcar inimigo derrotado, recompensar uma única vez, retirar alvo morto e agendar reaparecimento.
6. Se o jogador morrer, bloquear combate e oferecer retorno ao refúgio com vida restaurada.

Valores de teste: ataque básico a cada 1,5 s, golpe especial com dano base × 1,8 e recarga de 6 s, dano mínimo de 1; dano básico = max(1, ataque − defesa do alvo). Distância de seleção proposta: 12 unidades. Não criar debuffs, mana, crítico ou equipamento funcional ainda.

### Criaturas piloto (propostas)

| Criatura | Vida | Ataque | Defesa | XP | Moedas |
|---|---:|---:|---:|---:|---:|
| Rato silvestre | 24 | 4 | 0 | 15 | 1 |
| Lobo do bosque | 45 | 7 | 1 | 30 | 3 |
| Guardião de pedra (ruína) | 90 | 12 | 3 | 60 | 6 |

Usar valores testáveis e ajustar com partidas. Inimigos podem ficar ociosos, patrulhar, detectar o jogador, perseguir, atacar, retornar à origem e reaparecer. O retorno impede arrastar criaturas pelo mapa inteiro.

## 6. Direção visual

**Residências humanas.** A referência aprovada em [[M2.5.7]] é a Timberstone 3D com PBR + AO, luz e sombras dinâmicas, 80 pixels por metro projetado e escala humana. Usar portas de 2,20–2,40 m e pavimentos de aproximadamente 2,80–3,20 m como guias. Escalar uniformemente em relação ao humano de 1,80 m e ao anão de 1,40 m. A densidade projetada independe da resolução UV. A exceção de mapas maiores nos laboratórios não redefine o limite geral de texturas.

**Direção aprovada em [[M2.5.9]]** — fantasia medieval clássica em PSX aprimorada. Proporções naturais, geometria econômica, volumes legíveis, texturas pixeladas e materiais envelhecidos com paleta regional. Preservar a composição, profundidade, iluminação e sombras da [[M2.5.8-Revisao]]. Não simular tremulação de vértices ou distorções de textura. A grade inicial de 80 px/m é projetada. O limite artístico permanece 256 × 256. Capturas pré-renderizadas maiores e fontes de comparação em alta resolução permanecem exceções locais. Aprovada em [[M2.5.9-Revisao]] a combinação de impostores com profundidade LOLIPOP (predominantes) e Poly Haven (complementares). [[M2.5.11]] aprovada para Pinávia. Predominância LOLIPOP de 80% com 20% Poly Haven, recorte solar, contato e profundidade real sem revelação artificial. Oito estruturas a 96 px/m, grade e vegetação a 80 px/m. Cor C a 22% e AO arquitetônico a 100% com raio de 95 cm. Timberstone continua 3D. Mantida a exceção local dos materiais de referência. M2.6 tratará de relevo e hidrografia.

### Câmera e enquadramento

- Projeção ortográfica, azimute inicial de 45° e elevação aproximada de 35,264° (isometria clássica), acompanhando o personagem suavemente.
- Zoom limitado, sem rotação livre no protótipo. O jogo deve conservar profundidade por sombras de contato, silhuetas e oclusão.
- Interiores ficam para fases seguintes. Árvores e construções não devem ocultar o personagem permanentemente; priorizar posicionamento de cenário, depois ocultação parcial.

### Padrões artísticos obrigatórios

| Elemento | Direção inicial |
|---|---|
| Textura | 16×16, 32×32, 64×64, 128×128 ou 256×256; máximo de 256 em largura e altura |
| Filtro | Nearest na ampliação; testar mipmaps na redução para conter cintilação |
| Geometria | Silhuetas low poly; usar poucos materiais e reaproveitar componentes |
| Personagem | Modelo humanoide articulado simples com roupa original, leitura clara em vista superior |
| Vegetação | Copas e galhos simplificados, agrupamentos variados, escala coerente |
| Construções | Kit modular: parede, telhado, porta, janela, cerca e ruína |
| Luz | Sol direcional e luz ambiente/hemisférica, sombras simples |
| Fundo | Céu e neblina suaves e discretos; sem efeitos que escondam gameplay |
| Interface | Medieval sóbria, contrastada, legível e distinta das referências |

Orçamento artístico experimental: 500–1.500 triângulos por personagem principal, 200–800 por criatura, 100–600 por árvore modular, 100–2.000 por casa, a ajustar por repetição, distância e testes. Texturas artísticas respeitam o máximo de 256×256; resolução do canvas, tela, framebuffer e mapas de sombra não são texturas artísticas e não seguem esse limite.

### Produção de recursos com ChatGPT

1. Definir ficha de cada modelo (dimensões, material, silhueta e função).
2. Criar protótipo de malha e UV por código; gerar texturas originais ou procedurais.
3. Validar dimensão real e aparência do arquivo, inclusive na câmera do jogo.
4. Exportar recursos em GLB quando fizer sentido; registrar origem e licença.
5. Criar variantes reaproveitando geometria e materiais, sem copiar conteúdo protegido.

Na v0.1, é aceitável usar malhas provisórias de boa leitura. Modelagem detalhada e animações avançadas não são pré-requisito.

## 7. Interface, feedback e acessibilidade

- Vida do jogador, nível e barra de experiência.
- Janela do alvo com nome, vida e indicação de alcance.
- Barra inferior com duas habilidades e recargas.
- Pequenas mensagens de dano, XP e moedas.
- Menu de pausa com continuar, salvar e reiniciar (com confirmação).
- Contraste suficiente, texto legível no desktop, indicação de estado além de apenas cor.
- Pausar a simulação local quando a aba perde foco; entrada de texto não deve disparar ações de jogo.

## 8. Escopo da primeira versão jogável

**Entrega v0.1 = recorte vertical single-player, hospedável no GitHub Pages.**

- [x] Um avatar controlável e câmera isométrica funcional.
- [ ] Terreno navegável com refúgio, bosque, ruína, trilhas e saída futura.
- [ ] Colisões, modelos originais simples e texturas no máximo 256×256.
- [ ] Seleção Tab/clique, ataque básico, golpe especial, inimigos e feedback.
- [ ] XP, nível, moedas, derrota, reaparecimento e retorno ao refúgio.
- [ ] HUD mínima e progresso salvo localmente.
- [ ] Versão estática compilada e testada em navegador desktop.

**Explicitamente fora da v0.1:** multiplayer real, contas online, banco de dados central, comércio, PvP, guildas, profissões, sistema de classes, inventário/equipamentos completos, continente inteiro, grandes dungeons, editor visual de mapas, ciclo dia/noite e lançamento comercial.

## 9. Critérios de sucesso

Uma pessoa sem conhecimento prévio do projeto abre o link, entende os controles, explora sem travar, identifica a criatura selecionada, vence combates, sobe ao menos um nível, visita a ruína, morre ou retorna ao refúgio e consegue recuperar o progresso após recarregar a página. Os recursos obedecem à identidade visual e o desempenho é medido em hardware representativo.

Esse teste comprova a fundação do RPG, não a viabilidade de um MMO. O multiplayer será validado separadamente.

## 10. Decisões abertas

Nome definitivo, lore e povos, classes, morte no online, regras de PvP, curva final de XP, economia, distribuição do conteúdo e hospedagem de servidor. Não bloquear o primeiro protótipo por essas definições.

Documento complementar: `Plano_Tecnico_v0.1.md`.
