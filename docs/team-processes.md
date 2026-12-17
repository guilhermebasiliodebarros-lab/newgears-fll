# Processos da equipe

## Planejamento e rodízio

Na aba **Rodízio**, abra **Configurar planejamento da temporada** para escolher data inicial, quantidade de semanas, dias de treino, prazo dos relatórios e papéis dos integrantes. Capitãs e capitães ficam em Gestão; aprendizes alternam Engenharia e Inovação. Alunos fora da escala mantêm a estação atual.

Para férias e pausas, informe uma data de cada semana sem atividade. O calendário pula essas semanas sem avançar o ciclo da distribuição. Os dias de treino configurados também são usados no check-in.

A distribuição exibida é uma prévia. **Aplicar rodízio** atualiza os escalados em uma transação e preserva suas entregas. Uma semana aplicada não pode ser reaplicada. O histórico oferece **Desfazer distribuição**, que só restaura estações se nenhum aluno tiver recebido outra distribuição ou alteração manual depois.

Os cadastros anteriores continuam ativos por padrão. O planejamento legado é convertido para referências por ID ao salvar, mantendo a distribuição conhecida de 2026 como ponto de partida.

## Avaliações e convocação para o torneio

Em **Avaliações → Avaliação semanal**, use **Semana da avaliação** para escolher uma data da semana que deseja preencher ou corrigir. Os botões **Semana anterior**, **Próxima semana** e **Voltar à atual** permitem navegar sem limite de doze semanas. O resumo e as pendências acompanham a semana escolhida; as notas são gravadas por aluno e semana, sem substituir as de outro período. Quando há avaliações pendentes na semana passada, um atalho permite abri-las diretamente.

O **Calendário de avaliações** mostra semanas completas, incompletas e sem avaliação desde o início da temporada, com filtro por mês ou toda a temporada. Cada semana informa os nomes pendentes e pode ser aberta por um clique. As pendências consideram os integrantes ativos que já haviam entrado na equipe no período; semanas de pausa planejadas não geram cobrança. O filtro **Mostrar somente alunos ainda não avaliados** facilita completar o período escolhido.

Notas e feedbacks em preenchimento nas avaliações semanais, de apresentação e dos relatórios são guardados a cada edição no navegador, separados por técnico e temporada. Após atualizar ou fechar a aba, **Rascunhos recuperados → Continuar avaliação** reabre o aluno e o período corretos. **Descartar rascunho** remove apenas o preenchimento local. A nota só é divulgada e entra nos gráficos ao salvar a avaliação; sucesso remove o rascunho enviado, falhas mantêm a escrita, e novas edições feitas durante o envio são preservadas. Se o navegador não permitir gravar rascunhos, a tela informa a falha. Esses rascunhos não sincronizam entre dispositivos e não fazem parte do backup do banco.

Em **Evolução individual**, o técnico escolhe o aluno e consulta os cinco critérios em um gráfico de 0 a 5, com filtro por critério e período, pontuação da última avaliação, variação e tabela acessível. Cada aluno encontra seu próprio gráfico em **Meu feedback**. Somente avaliações semanais completas e com notas válidas entram no gráfico. Semanas sem nota não viram zero; intervalos sem avaliação interrompem as linhas. Com uma única avaliação, não é calculada variação.

Em **Prontidão para o torneio**, o técnico prepara até seis integrantes na coluna **Torneio**. Essa lista fica em `finalSprintTournamentDrafts`, carregada somente no painel técnico. Marcar ou retirar pessoas não altera a convocação oficial. Use **Divulgar convocação**, confira os nomes e selecione **Confirmar divulgação** para atualizar os participantes oficiais de uma vez. A publicação verifica a revisão da lista, a temporada ativa e a situação dos alunos; alterações concorrentes exigem nova conferência. Uma lista vazia permite retirar uma convocação existente após confirmação. Convocações já existentes continuam oficiais até a publicação de uma alteração. O CSV diferencia a lista em preparação da convocação divulgada.

Após a divulgação, cada convocado recebe a mensagem ao entrar em seu painel; quem estiver conectado também recebe a atualização. A mensagem tem confetes e fogos animados pela tela durante oito segundos e pode ser fechada pelo botão ou por Escape. O modo leve usa menos partículas sem desligar a celebração. Quando o dispositivo pede menos movimento, a animação automática fica desativada e o botão **Ativar fogos** permite iniciá-la por escolha do aluno. O botão **Repetir fogos** reinicia os efeitos dentro do pop-up. Um destaque permanente no painel permite rever a convocação. Retirar alguém da convocação oficial remove o destaque, e convocações de outras temporadas não aparecem no ciclo atual.

Para desfazer um teste com um único convocado, desmarque **Na lista** e use **Retirar convocação oficial → Confirmar retirada**. A remoção de uma lista já carregada e a retirada das últimas convocações usam gravações atômicas sem novas leituras, preservando integrantes adicionados por outro técnico. A tela aguarda a confirmação do banco e mantém a mensagem específica de erro quando a alteração é recusada, incluindo cota excedida ou falta de permissão.

## Chamada

A chamada registra Presente, Atraso, Falta ou Falta justificada, com observação. Uma justificativa exige motivo. Atraso conta como presença; falta justificada não entra no denominador do percentual. Os totais de frequência existentes são preservados como base.

Corrigir uma data altera apenas a diferença em relação à chamada anterior, sem adicionar outra aula. Presenças e totais são confirmados juntos; falhas não deixam uma gravação parcial. O resumo por período mostra presenças, atrasos, faltas e justificativas registrados nas sessões do ciclo atual.

## Tarefas

Autoria original e participantes passam a ser campos separados. A autoria permanece quando alguém entra, sai ou assume a tarefa. Nomes antigos são interpretados de forma compatível ao atualizar um registro legado.

Ao enviar para revisão, o aluno descreve o resultado e como o verificou; um link HTTP/HTTPS é opcional. A espera fixa de três horas foi removida. O técnico aprova ou devolve com um motivo, e as mudanças ficam no histórico da tarefa. Alterações simultâneas de etapa são detectadas.

## Relatórios

No acesso autenticado, o técnico encontra **Entregas esperadas da semana** em Relatórios Semanais. Selecione uma data para consultar a semana correspondente. O painel compara integrantes e relatórios pelo ID do aluno e início da semana, mostrando Entregue, A entregar, Atrasado ou Dispensado.

Dispensas exigem motivo e podem ser removidas pelo técnico. Elas são gravadas pela API autenticada; falhas no carregamento não são interpretadas como falta de entrega. Novos relatórios recebem a temporada ativa no servidor. Arquivos antigos sem temporada pertencem ao ciclo legado e continuam consultáveis no histórico e por seus links.

## Inativar e reativar o acesso de alunos

Em **Alunos → Gerenciar → Inativar acesso**, confira o nome e use **Confirmar inativação**. Relatórios, arquivos, diário, tarefas, avaliações, notas, presenças, XP e conquistas permanecem vinculados ao mesmo cadastro. O integrante sai dos fluxos ativos e não consegue entrar pelo login do sistema. Sessões abertas são encerradas ao receber a atualização do cadastro. A inativação e o registro de quem a realizou são gravados juntos; uma falha mantém a confirmação aberta para nova tentativa.

Para consultar o cadastro, escolha **Inativos** no filtro de situação. Para devolver o acesso, abra **Gerenciar → Reativar acesso → Confirmar reativação**. A conta e os dados anteriores são reutilizados. Confira o planejamento e o rodízio antes de incluí-lo nas próximas atividades. Cadastros anteriormente arquivados aparecem nesse mesmo filtro. Editar o perfil não sobrescreve XP, presença ou entregas com valores antigos do formulário.

O acesso autenticado também recusa requisições de alunos inativos na API de relatórios, mesmo com um token anterior à inativação; o técnico continua podendo consultar os arquivos. No acesso legado, o bloqueio de login e encerramento de sessão são controles da aplicação: a autorização direta no banco depende da migração e das regras descritas no [guia de autenticação](auth-migration.md).

## Encerrar temporada

Confira o nome das temporadas, o início do próximo ciclo e as pendências. Escolha se tarefas abertas, compromissos pendentes e o projeto de inovação devem continuar. O ciclo seguinte começa com a equipe vazia. Cadastre os aprovados em **Alunos** depois do processo seletivo, inclusive quem participou de um ciclo anterior. Os cadastros antigos, com XP, conquistas, frequência e entregas, ficam acessíveis no histórico da temporada encerrada. O projeto anterior também fica no histórico.

Tarefas, agenda, avaliações, chamadas, aplicações do rodízio, diário, treinos, evolução do protótipo, contatos, divulgação, decisões, XP e check-ins ficam associados ao ciclo encerrado. Relatórios recebem a temporada pela API. Código, anexos, versões do robô e materiais compartilhados continuam como acervo reutilizável.

O encerramento grava uma trava no banco. A equipe aguarda a conclusão e o técnico pode **Retomar encerramento** após uma queda de conexão. As escolhas originais e o ID da próxima temporada são reaproveitados. Cópias de pendências usam IDs determinísticos para evitar duplicação na retomada.

## Nova gestão da temporada

Antes da virada, abra **Gestão → Testar próxima temporada** no perfil do técnico. Você pode alternar entre técnico e aluno, editar os destinatários, confirmar uma ocorrência, consultar a caixa de e-mails de teste e simular a troca de integrante e a virada. A prévia usa dados fictícios em armazenamento de sessão do navegador. Para abrir a prévia de 2027 nesta cópia local, execute `npm run previa:2027` e acesse [Prévia 2027](http://127.0.0.1:5196/previa-2027/).

Em **Encerrar temporada**, mantenha marcada a opção **Ativar a nova gestão no próximo ciclo**. Use **Definir a data depois** se o primeiro treino ainda estiver a combinar. O ciclo fica preparado com o histórico arquivado. Informe a data em **Rodízio → Configurar planejamento da temporada** para montar o calendário. Quando a data chegar, o painel **Hoje** concentra a chamada, as prioridades e os pedidos de ajuda.

As atividades vão das 07h às 11h, com pausa das 09h às 09h30 e lanche até as 09h20. O aluno pede ao técnico antes de sair para água ou banheiro. Das 11h às 11h20 ocorre a avaliação final. Depois, o período fica livre até as aulas às 12h40.

Em **Hoje → Avaliação do treino**, o aluno registra uma foto ou captura e um resultado parcial em cada bloco, das 07h15 às 09h e das 09h50 às 11h. Em pesquisa, informa também a fonte ou o contato. O sistema grava o horário em que recebe cada registro.

Das 11h às 11h20, o aluno escolhe a atividade principal e prepara um roteiro breve. Para montagem, programação ou teste, descreve o ponto de partida, o que fez, o que observou e o próximo passo. Para pesquisa, descreve a pergunta, a fonte ou contato, a descoberta ou pendência e o próximo passo. O roteiro reúne os registros do treino para o aluno explicar ao técnico com as próprias palavras. O técnico pode confirmar a apresentação nesse mesmo dia.

Na prévia, use **Horário da avaliação na simulação**. No site oficial, as fotos e as revisões individuais usam o mesmo acesso autenticado e a mesma proteção do Firestore exigidos para a gestão privada. As fotos ficam vinculadas ao dia e à temporada, acessíveis ao próprio aluno e ao técnico.

Na prévia, **Avisos e suplentes → E-mails da gestão para 2027** guarda o cadastro neste navegador, inclusive ao reiniciar os dados fictícios. A gestão passa a aparecer nos avisos simulados das novas confirmações depois de **Simular arquivamento e ativação**. Para o uso oficial, a versão publicada usa os destinatários configurados na temporada ativa. [Abrir o cadastro na prévia](http://127.0.0.1:5196/previa-2027/?testar=gestao&canal=outlook)

Em **Hoje → Fila de trabalho → Entregas em risco**, confira tarefas a fazer ou em andamento que estão vencidas ou precisam de responsável ativo, prazo ou critério de conclusão. Use **Ajustar entrega** para abrir o cartão. Confira também quem tem apenas tarefas bloqueadas em **Alunos sem tarefa disponível** e, para redistribuir, abra **Ver carga da equipe**. Os horários limite usam o horário de Brasília.

Em **Próximas entregas**, o técnico vê os prazos dos próximos sete dias. Para reservar os treinos finais para ensaios, registre um prazo interno de fechamento na **Agenda** como **Prazo / Entrega**. O próximo marco aparece acima dos cartões da semana. No perfil do aluno, **Minhas prioridades** vem antes do roteiro de avaliação e destaca a primeira tarefa disponível.

No perfil novo, **Hoje** abre o **Kanban**, o **Diário**, a **Agenda** e, para o técnico, **Alunos**. Uma tarefa tem responsável, prazo e critério de conclusão. No Kanban, o horário limite é opcional e usa o horário de Brasília. A caixa de lembretes destaca tarefas vencidas para o técnico e os respectivos responsáveis. Enviar a tarefa para revisão retira esse aviso. No celular, os atalhos do Kanban levam diretamente à etapa escolhida. Na Agenda, selecione o título de uma entrega para abrir o cartão. O aluno pode vincular ao Diário uma tarefa aprovada e inserir o resultado no texto. O técnico consulta esses registros por aluno e semana. O relatório semanal permite inserir os próprios fechamentos da semana no resumo.

Treino, chamada, rodízio e acompanhamento da equipe funcionam antes da escolha do torneio. A Central de competição começa com a modalidade em aberto e a lista de critérios vazia. Quando houver regulamento, abra **Central de competição → Configurar competição**. Os materiais da temporada encerrada ficam disponíveis pelo histórico. Na prévia, alunos, tarefas, compromissos e diários são fictícios.

### XP da equipe e progresso individual

A primeira aprovação de uma tarefa no Kanban concede 20 XP a cada participante vinculado e ativo. A aprovação registra o crédito no mesmo lançamento e reabrir a tarefa não paga novamente. Ocorrências permanecem em **Convivência**. O saldo acompanha cada integrante e o extrato exibe as movimentações da temporada atual.

Em **Hoje → Avaliação do treino → Avaliação do dia anterior**, a rubrica de cada treino abre no dia seguinte das 09h30 às 09h50, no horário de Brasília. O técnico recebe um aviso no painel **Hoje** quando faltam avaliações após o horário. Em **Avaliações pendentes**, selecione o dia original para repor quando puder. Use os botões de 0, 2, 5, 7 e 10 XP para marcar cada critério. A rubrica acompanha a atividade principal. No primeiro treino, o registro do ponto de partida serve como evidência quando o aluno explica o que ele mostra. Uma pesquisa pode ser avaliada pela fonte e pela próxima ação enquanto o contato está pendente. Abra as evidências e, se quiser, registre uma pergunta curta. **Salvar e abrir próximo aluno** lança o XP, atualiza a contagem e abre a rubrica do próximo integrante pendente. O extrato **Meu XP** mostra o total da avaliação e o XP de cada item. A primeira finalização registra a avaliação e o XP do aluno no mesmo lançamento. O segundo bloco de evidências começa às 09h50.

Em **Hoje → Avaliação do treino → Revisão semanal**, reúna os registros da semana anterior e confira o que cada aluno consegue explicar e demonstrar. A rubrica lança XP uma vez por semana e integrante. Cada critério rende 0, 2, 5, 7 ou 10 XP e cada item adicional marcado rende 2 XP. Use **Registrar falta** e depois **Liberar reposição** para adiar a revisão. O aviso aparece no painel individual do aluno. Na prévia, abra **Testar prazos e avaliação com XP** para avançar o relógio e experimentar a rotina com Alex de Teste.

Em **Meu XP**, o aluno abre o próprio saldo, nível e extrato. O painel **XP da equipe** mostra posições, empates, extratos e ajustes com motivo. Para habilitar a classificação na versão publicada, configure `TEAM_XP_COACH_UID` no servidor Cloudflare com o UID da conta Firebase do técnico responsável. O endpoint também exige um vínculo ativo de técnico. A classificação fica fora do modo TV do novo ciclo.

Antes de publicar, confira as permissões das coleções legadas `students` e `xpRecords` com a conta de aluno. Os saldos ainda são gravados no cadastro existente e a migração dos perfis compartilhados e privados está descrita em [Acesso autenticado](auth-migration.md).

### Testar a entrega de e-mail antes da virada

Em [Convivência da prévia](http://127.0.0.1:5196/previa-2027/?testar=ocorrencia), use **Preparar ocorrência de teste**, confira a orientação e clique em **Confirmar e enviar para mim**. A confirmação alimenta a contagem fictícia e prepara os avisos simulados para a equipe. O e-mail real contém a data, a contagem e o prazo da janela e é dirigido apenas ao endereço de teste. Em caso de falha, use **Tentar enviar novamente** no mesmo formulário. O botão **Confirmar e abrir rascunho no meu e-mail** permite concluir o envio manualmente.

Use **Caixa de teste → Enviar pelo sistema** para conferir a entrega de uma mensagem de exemplo sem registrar nenhuma ocorrência.

- **Neste computador**, use o campo **Chave do Resend para este teste** para informar sua chave de envio do Resend. O servidor local usa a credencial em memória somente para aquela tentativa, e o formulário limpa o campo em seguida. Para reaproveitar a configuração, salve `EMAIL_API_KEY` no arquivo `.env.local` e clique em **Verificar novamente**. O remetente padrão do teste é `onboarding@resend.dev`, que pode enviar ao e-mail da própria conta Resend. Para outro destino, defina `EMAIL_FROM` com o remetente do seu domínio verificado. [Remetente de teste do Resend](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
- **No site publicado**, configure a chave no ambiente do Cloudflare Pages e acesse pela conta Firebase do técnico vinculada à equipe. O teste envia apenas ao endereço dessa conta. Uma resposta de sucesso exibe o protocolo aceito pelo Resend. A chegada é conferida na caixa de entrada ou no spam.
- **Pelo aplicativo de e-mail**, o botão abre um rascunho endereçado a você. O envio é manual e usa sua conta de e-mail. A caixa de avisos simulados continua disponível mais abaixo para conferir como ficariam os avisos individuais.

### Testar pelo Outlook institucional

A prévia local pode acionar diretamente um fluxo dedicado do Power Automate. O destino do piloto é `OUTLOOK_PREVIEW_RECIPIENT`, definido no `.env.local` da cópia e na ação de envio do fluxo. A prévia encaminha os dados fictícios da ocorrência e seu protocolo. [Webhook do Microsoft Teams](https://learn.microsoft.com/en-us/connectors/teams/#microsoft-teams-webhook) · [Office 365 Outlook](https://learn.microsoft.com/en-us/connectors/office365/)

1. No Power Automate, adicione o gatilho padrão **Quando uma solicitação de webhook do Teams é recebida** ao fluxo de teste. A prévia usa o formato de cartão aceito pelo gatilho para transportar o texto do aviso.
2. Adicione **Office 365 Outlook → Enviar um e-mail (V2)**. Use sua conexão institucional e fixe o mesmo endereço em **Para**. Defina um assunto de teste e preencha **Corpo** com a expressão `triggerBody()?['attachments']?[0]?['content']?['body']?[0]?['text']`.
3. Na configuração com URL assinada, use `OUTLOOK_PREVIEW_MODE=direct` na cópia da prévia. Guarde o link gerado em `%LOCALAPPDATA%\New Gears\Outlook Preview\flow.url`, fora da pasta sincronizada. O servidor local também aceita `OUTLOOK_PREVIEW_FLOW_URL` como variável de processo.
4. Abra o teste, prepare a ocorrência fictícia e selecione **Confirmar e encaminhar ao Outlook**. A prévia exibe o protocolo assim que o Power Automate aceita o aviso. Confira o histórico do fluxo e a Caixa de Entrada pelo protocolo. [Testar ocorrência pelo Outlook](http://127.0.0.1:5196/previa-2027/?testar=ocorrencia&canal=outlook)

Nas cópias sem o modo direto, a prévia também reconhece a pasta **New Gears - Teste Outlook 2027** do OneDrive. Essa configuração depende da sincronização do aplicativo do Windows e do gatilho **Quando um arquivo é criado**. [OneDrive for Business](https://learn.microsoft.com/en-us/connectors/onedriveforbusiness/)

Em **Convivência**, confirme ou anule um registro após revisar o fato. A contagem usa a data do fato nos últimos 14 dias corridos, com virada à meia-noite de Brasília. Orientações e registros em análise ficam no histórico. A terceira confirmação no período abre uma revisão que continua visível até a decisão. Após ouvir o aluno e revisar o caso com a coordenação, o técnico pode manter o integrante ou confirmar o desligamento e escolher um suplente preparado. O sistema preserva os registros, ajusta os acessos e atualiza o rodízio quando há um suplente. Confira tarefas abertas e o primeiro treino em seguida.

Em **Avisos e suplentes**, cadastre o técnico, os endereços da gestão e o e-mail de cada aluno. Ao ativar os avisos, a confirmação envia mensagens individuais com a data do fato, a contagem e o dia em que a ocorrência mais antiga cai da janela. Os detalhes ficam no painel autenticado. Use **Ver aviso por e-mail** no registro para conferir a fila ou reprocessar uma falha. Para incluir um suplente, comece com um cadastro inativo em **Integrantes**, adicione-o à lista e indique quando estiver preparado.

Para habilitar registros reais, conclua o [acesso autenticado](auth-migration.md), integre o bloco `seasonManagement` de `firestore.weekly-reports.rules` e exclua essa árvore das permissões legadas abrangentes. Publique o frontend e a função juntos e defina `TEAM_MANAGEMENT_ENABLED=true` no ambiente do Cloudflare. A API usa as credenciais Firebase dos relatórios e, para envio, `EMAIL_API_KEY`, `EMAIL_FROM` com domínio verificado no Resend e `APP_URL`. Cadastre os destinatários e valide a entrega com contas de teste antes de avisar alunos. Registros de convivência arquivados são acessíveis ao técnico na seleção de temporada, em **Convivência**.

## Guia da seleção

Em **Hoje → Programação da manhã**, abra **Guia da seleção** ou acesse `/previa-2027/selecao/`. A turma pode ler o guia antes de ter contas. No **Modo apresentação**, avance por etapas com os botões ou as setas do teclado. Use **Ver guia completo** para voltar à leitura. A última etapa abre o cenário fictício de Alex no perfil Aluno em outra aba.

## Bloqueios de tarefas

O Kanban oferece **Bloquear** para o técnico e para os participantes de cada tarefa. Registre o motivo, a categoria e, se necessário, quem pode ajudar ou qual tarefa precisa terminar primeiro. A tarefa permanece em sua etapa e recebe destaque; o filtro **Somente bloqueadas** ajuda a localizar impedimentos.

O técnico também pode definir **Gears por participante** na criação ou pelo cartão. Ao aprovar o resultado, confirma o valor e os responsáveis; cada participante cadastrado e ativo recebe o valor integral uma única vez. A aprovação e os créditos são atômicos. Zero desativa a recompensa, e reabrir uma tarefa já paga não gera novo pagamento. Veja [regras e histórico das recompensas](giro-shop.md#recompensa-automática-no-kanban).

O avanço é recusado enquanto o bloqueio estiver aberto. Para liberar, registre a solução. Dependências precisam estar concluídas e ciclos entre tarefas são recusados. As ações ficam em um histórico separado das revisões.

## Indicadores e backup

A aba **Evolução** reúne **Indicadores**, **Backup** e **Lembretes**. Nos indicadores, selecione até 366 dias para comparar com o período anterior de mesma duração. Pontualidade considera apenas tarefas concluídas com prazo; retrabalho considera devoluções da revisão. Sem registros suficientes, o painel mostra **Sem base**. A tabela semanal pode ser exportada em CSV.

Em **Evolução → Backup**, **Baixar relatório em PDF** gera um documento legível com integrantes, projeto, tarefas, agenda, chamadas, treinos, avaliações e outros registros textuais da temporada selecionada. O PDF tem seções, paginação e suporte a acentos. Dados ausentes não são inventados; relatórios privados indisponíveis são informados no documento. Imagens e o conteúdo interno de anexos PDF/Word não são incorporados. Fontes Noto Sans licenciadas acompanham o site, e a geração ocorre no navegador com [pdf-lib](https://pdf-lib.js.org/).

A opção **Incluir o relatório da equipe em PDF no ZIP** funciona também no acesso legado e vem marcada por padrão. O ZIP inclui o arquivo `relatorio-da-equipe.pdf`, listado com tamanho e SHA-256 no manifesto. O PDF também pode ser baixado diretamente, sem ZIP.

O backup exporta um ZIP com `dados.json`, `manifesto.json` e, selecionado, o relatório legível da equipe em PDF e, no acesso autenticado, os anexos originais PDF/Word dos relatórios. Escolha a temporada ativa, uma arquivada ou todas. Cadastros e materiais compartilhados acompanham os registros; senhas, contas de autenticação e filas privadas ficam fora. Cada arquivo listado no manifesto tem tamanho e SHA-256.

Arquivos referenciados por links externos não são baixados. No acesso legado, os relatórios privados ficam de fora e essa omissão é registrada; o PDF dos dados da equipe continua disponível. A opção de anexos originais aparece apenas quando há acesso autenticado aos relatórios. O PDF gerado apresenta os registros do sistema. Os anexos originais dos alunos mantêm seu formato e só acompanham o ZIP quando selecionados; eles não são convertidos para PDF. Falhas ao baixar arquivos selecionados interrompem a exportação. Há um limite de 250 MB para esses arquivos por exportação. Os dados são lidos durante o intervalo informado no backup, sem uma trava sobre edições normais da equipe; uma mudança de temporada durante a leitura interrompe o processo.

A restauração é manual. Guarde o ZIP em um local independente do site. Para ativar e conferir os e-mails automáticos, consulte [configuração dos lembretes](reminders-setup.md).

## Publicação e validação dos processos

Publique frontend e funções da API juntos para disponibilizar o novo endpoint de dispensas. Integre os blocos de `firestore.weekly-reports.rules` às regras do ambiente, incluindo a verificação de aluno arquivado. O arquivo é um complemento às regras existentes, não uma substituição das permissões das demais abas.

As novas transações precisam das permissões de leitura e gravação nas coleções `rotationApplications`, `attendanceSessions`, `teamSeasons` e suas subcoleções `students` e `workspace`, além de `settings/workspace_season`. As dispensas são acessadas somente pelo servidor em `weeklyReportExpectations`.

A preparação da convocação também usa `finalSprintTournamentDrafts`, incluída no arquivo e no backup da temporada. No acesso autenticado, integre o bloco dessa coleção em `firestore.weekly-reports.rules`, com leitura e gravação exclusivas do técnico. Regras globais permissivas devem excluir essa coleção para preservar a privacidade da lista. A divulgação atualiza a coleção oficial `finalSprintSelectionScores` em uma única transação; os alunos continuam lendo somente seus próprios registros oficiais.

Execute `npm test` e `npm run build`. A suíte `teamProcesses` usa um adaptador de transações em memória e cobre repetição, rollback, revisão e retomada. Ela não valida as regras efetivamente publicadas no Firebase; essa conferência exige o ambiente configurado.
