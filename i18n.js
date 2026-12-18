/*
  Rock stage in Portuguese.

  The game is written in English. When Portuguese is chosen (Settings > Language), this file translates
  every text as it reaches the page: fixed labels by an exact-match table (DICT), texts that carry a name
  or a number by patterns (PATTERNS). The game's canvas text goes through the same translator (tx).

  Song titles, band names, lyrics and nicknames are never translated: elements marked data-raw are skipped.
  A text with no entry stays in English and is remembered in RockLang.missed(), which is how the table
  is checked for gaps. Adding a text to the game means adding its line here.
*/
{
const lang = (() => { try { return JSON.parse(localStorage.getItem('rock-lang')) || 'en'; } catch { return 'en'; } })();

// ---------- Fixed texts ----------
const DICT = {
  // header, modes, tabs
  'Close': 'Fechar', 'Full screen': 'Tela cheia', '2 players': '2 jogadores', 'Video': 'Vídeo',
  'Mode': 'Modo', 'Song options': 'Opções da música', 'Play': 'Tocar', 'Practice': 'Treino', 'Challenges': 'Desafios', 'Settings': 'Ajustes',
  'Turn your phone sideways': 'Vire o celular de lado', 'Rock stage plays in landscape.': 'O Rock stage roda na horizontal.',
  // song list
  'Search band or song': 'Buscar banda ou música', 'Sort songs': 'Ordenar músicas', 'As listed': 'Ordem original', 'Band A-Z': 'Banda A-Z', 'Song A-Z': 'Música A-Z',
  'Shortest first': 'Mais curtas primeiro', 'Newest added': 'Adicionadas por último', 'My best scores': 'Minhas melhores pontuações',
  'Show songs': 'Mostrar músicas', 'All songs': 'Todas as músicas', 'Genre': 'Gênero', 'Decade': 'Década', 'Any year': 'Qualquer ano',
  'Filter by your progress': 'Filtrar pelo seu progresso', 'Everything': 'Tudo', 'Favorites': 'Favoritas', 'Recently played': 'Tocadas recentemente',
  'Not played yet': 'Ainda não tocadas', 'Under 5 stars': 'Menos de 5 estrelas', 'No full combo yet': 'Sem combo completo',
  'Random': 'Aleatória', 'Pick a random song from this list': 'Escolhe uma música aleatória desta lista', 'Songs': 'Músicas', 'Videos': 'Vídeos',
  'No song matches that search and those filters.': 'Nenhuma música bate com essa busca e esses filtros.', 'Go to it': 'Ir até ela', '✓ Done today': '✓ Feita hoje',
  'Comedy and memes': 'Comédia e memes', 'Punk and emo': 'Punk e emo', 'Alternative and indie': 'Alternativo e indie', 'Pop and dance': 'Pop e dance', 'Other': 'Outros',
  // GitHub and imports
  'Your songs on GitHub': 'Suas músicas no GitHub', 'Repository': 'Repositório', 'Read-only key': 'Chave só de leitura', 'paste once per browser': 'cole uma vez por navegador',
  'Load my songs': 'Carregar minhas músicas', 'Forget key': 'Esquecer a chave',
  'The key is kept only in this browser and sent only to GitHub. Songs stream into memory and are never saved to disk.': 'A chave fica só neste navegador e só é enviada ao GitHub. As músicas tocam direto da memória e nunca são gravadas no disco.',
  'Import Clone Hero songs (folder)': 'Importar músicas do Clone Hero (pasta)', "…or pick a song's files": '…ou escolha os arquivos de uma música', 'Import a MIDI file': 'Importar um arquivo MIDI',
  'How to get real songs with ready-made notes': 'Como conseguir músicas reais com as notas prontas', 'Search the song on': 'Procure a música no',
  ', the free library of charts made by players, and download it as': ', a biblioteca gratuita de charts feitos por jogadores, e baixe em',
  'Unzip it, then use "Import Clone Hero songs (folder)" and pick the song\'s folder (or a folder full of songs).': 'Descompacte e use "Importar músicas do Clone Hero (pasta)", escolhendo a pasta da música (ou uma pasta cheia de músicas).',
  'No chart for a song? Free AI charters such as': 'Não existe chart da música? Ferramentas gratuitas de IA como o',
  'make one from an audio file; import the folder they create the same way.': 'criam um a partir de um arquivo de áudio; importe a pasta que elas geram do mesmo jeito.',
  'Use only songs you have the rights to. Imported songs stay in this browser.': 'Use só músicas das quais você tem os direitos. As músicas importadas ficam neste navegador.',
  'Title': 'Título', 'Track to play': 'Faixa para tocar', 'Bass track': 'Faixa do baixo',
  'Drum-channel notes become the drum part; every other track is played by the band.': 'As notas do canal de bateria viram a parte da bateria; as outras faixas são tocadas pela banda.',
  'Add song': 'Adicionar música', 'Cancel': 'Cancelar',
  // song panel
  '♡ Add to favorites': '♡ Adicionar às favoritas', '♥ In your favorites': '♥ Nas suas favoritas', '＋ Add to the setlist': '＋ Adicionar ao setlist', '✓ In the setlist': '✓ No setlist',
  'Player 1': 'Jogador 1', 'Player 2': 'Jogador 2', 'Difficulty': 'Dificuldade', 'Easy': 'Fácil', 'Medium': 'Médio', 'Hard': 'Difícil', 'Extreme': 'Extremo', 'Not played': 'Não tocada',
  'Instrument': 'Instrumento', 'Part': 'Parte', 'Lead': 'Solo', 'Bass line': 'Linha do baixo', 'Drum part': 'Bateria',
  'Guitar': 'Guitarra', 'Bass': 'Baixo', 'Drums': 'Bateria', 'Rhythm guitar': 'Guitarra base', 'Keys': 'Teclado',
  'Highway': 'Pista', 'Highway look': 'Visual da pista', 'Classic': 'Clássica', 'Fretboard': 'Braço de guitarra',
  'Notes': 'Notas', 'Note look': 'Visual das notas', 'Pucks': 'Discos altos', 'Flat discs': 'Discos planos', 'Bars': 'Barras',
  'Note speed': 'Velocidade das notas', 'Play as': 'Jogar como', 'Versus: highest score wins': 'Versus: vence a maior pontuação',
  'Co-op band: one score, one crowd meter': 'Banda em co-op: uma pontuação, um medidor de público', 'Sync offset': 'Ajuste de sincronia',
  'Sound and light': 'Som e luz', 'Beat lines': 'Linhas de batida', 'Bloom': 'Brilho',
  "Can't-lose mode: keep playing however many notes you miss": 'Modo sem derrota: continue tocando, não importa quantas notas errar',
  'Play a short preview when I pick a song': 'Tocar uma prévia curta quando eu escolher uma música', 'Show lyrics while playing': 'Mostrar a letra durante a música',
  "Use the song's own background picture": 'Usar a imagem de fundo da própria música', 'Low effects, for slower computers': 'Efeitos reduzidos, para computadores mais lentos',
  'Colour-blind mode: new colours and a shape on each note': 'Modo para daltônicos: novas cores e uma forma em cada nota', 'Language': 'Idioma',
  'Controls: keys and controller': 'Controles: teclas e controle', 'Career and achievements': 'Carreira e conquistas', 'Timing calibration:': 'Calibração de tempo:',
  'Remove this imported song': 'Remover esta música importada', 'Loading the chart…': 'Carregando o chart…', "Loading the song's audio…": 'Carregando o áudio da música…',
  "This song's chart couldn't load. Check your connection and pick it again.": 'O chart desta música não carregou. Confira sua conexão e escolha de novo.',
  "This browser can't play the song's audio files (try Chrome or Edge).": 'Este navegador não toca os arquivos de áudio da música (tente o Chrome ou o Edge).',
  'Start for everyone in the room': 'Começar para todos na sala', 'Loading the setlist…': 'Carregando o setlist…',
  'Press two or three keys at once for chords and keep holding long notes. Hit every white note in a phrase to fill Boost, then press': 'Aperte duas ou três teclas juntas nos acordes e segure as notas longas. Acerte todas as notas brancas de uma frase para encher o Boost e aperte',
  'for double points.': 'para pontos em dobro.', 'pauses; arrows and': 'pausa; as setas e o', 'work in this list.': 'funcionam nesta lista.',
  // video mode
  'YouTube video or playlist link': 'Link de vídeo ou playlist do YouTube', 'Add videos': 'Adicionar vídeos', 'Record the notes': 'Gravar as notas', 'Remove this video': 'Remover este vídeo',
  'If notes feel early or late against the clip, slide the offset. Move it right if notes reach the line too early.': 'Se as notas parecem adiantadas ou atrasadas em relação ao clipe, mexa no ajuste. Vá para a direita se as notas chegam cedo demais.',
  // setlist, challenges, practice
  'Play the setlist': 'Tocar o setlist', 'Clear': 'Limpar',
  'The songs play one after another with your current level, and the results add up. A failed song ends the show.': 'As músicas tocam uma após a outra no seu nível atual, e os resultados se somam. Uma música perdida encerra o show.',
  'Mirror lanes (left and right swapped)': 'Faixas espelhadas (esquerda e direita trocadas)', 'Sudden death: the first missed note ends the song': 'Morte súbita: a primeira nota errada encerra a música',
  'Hidden notes: they fade out before the line': 'Notas ocultas: elas somem antes da linha', 'Song speed': 'Velocidade da música', '125% (higher pitch too)': '125% (o tom também sobe)',
  'Song speed stays normal online.': 'Online, a velocidade da música fica normal.', 'Song speed works on recorded songs only.': 'A velocidade da música só vale para músicas gravadas.',
  'Practice a part': 'Treinar um trecho', 'From': 'De', 'To the end of': 'Até o fim de', 'Speed': 'Velocidade', 'Practise this part': 'Treinar este trecho',
  'The part loops until you leave:': 'O trecho repete até você sair:', 'pauses. Slower speeds also lower the pitch. Practice never counts for scores.': 'pausa. Velocidades mais lentas também baixam o tom. O treino nunca conta para a pontuação.',
  'Practising one part works on recorded songs, in Solo.': 'O treino de um trecho funciona em músicas gravadas, no modo Solo.', 'Watch it played': 'Assistir a música tocada',
  'The game plays this song by itself at your level, so you can watch and learn it. Nothing is saved.': 'O jogo toca esta música sozinho no seu nível, para você assistir e aprender. Nada é salvo.',
  // online
  'Nickname': 'Apelido', 'Room code': 'Código da sala', 'e.g. band42': 'ex.: banda42', 'Join room': 'Entrar na sala', 'Leave room': 'Sair da sala', 'Joining…': 'Entrando…',
  "I'm ready": 'Estou pronto', '✓ Ready (click to undo)': '✓ Pronto (clique para desfazer)', 'Copy invite link': 'Copiar link de convite',
  'Invite link copied. Send it to your friends: it opens the game in this room.': 'Link de convite copiado. Mande para seus amigos: ele abre o jogo já nesta sala.',
  'Type a room code first (letters and numbers).': 'Digite primeiro um código de sala (letras e números).', 'Could not join the room right now. Try again in a moment.': 'Não deu para entrar na sala agora. Tente de novo daqui a pouco.',
  "This browser can't play online. Use 2 players here instead.": 'Este navegador não joga online. Use o modo 2 jogadores aqui.', 'The room closed. Join again.': 'A sala fechou. Entre de novo.',
  "A player couldn't connect directly (their network blocks it).": 'Um jogador não conseguiu conectar direto (a rede dele bloqueia).',
  "Imported songs live only in your browser, so they can't be started for the room. Pick another song.": 'Músicas importadas ficam só no seu navegador, então não dá para começá-las para a sala. Escolha outra.',
  "Someone started a song this page doesn't have.": 'Alguém começou uma música que esta página não tem.', "A song started, but it's still loading here. Join the next one.": 'Uma música começou, mas aqui ainda está carregando. Entre na próxima.',
  'Room': 'Sala', 'still playing…': 'ainda tocando…', 'in the lobby': 'na sala de espera', 'playing': 'tocando', 'finished': 'terminou', 'ready ✓': 'pronto ✓', 'failed': 'perdeu',
  // controls and calibration
  'Controls': 'Controles', 'Reset to default': 'Voltar ao padrão', 'Done': 'Pronto', 'cancels.': 'cancela.',
  'Click an action, then press the key (or controller button) you want for it. A key already in use swaps places.': 'Clique numa ação e aperte a tecla (ou botão do controle) que você quer para ela. Uma tecla já em uso troca de lugar.',
  'One player (keyboard)': 'Um jogador (teclado)', 'Two players: player 1': 'Dois jogadores: jogador 1', 'Two players: player 2': 'Dois jogadores: jogador 2', 'Both modes': 'Os dois modos',
  'Xbox controller': 'Controle de Xbox', 'Pause': 'Pausa', 'Press a key…': 'Aperte uma tecla…', 'Press a button…': 'Aperte um botão…',
  'No controller found yet: connect it and press any button.': 'Nenhum controle encontrado ainda: conecte e aperte qualquer botão.',
  'Timing calibration': 'Calibração de tempo', 'For speakers or headsets that play a little late (Bluetooth usually does). Press Start, then tap': 'Para caixas de som ou fones que tocam um pouco atrasados (o Bluetooth costuma atrasar). Aperte Começar e toque',
  'on every click you hear, like clapping along. One setting covers every song.': 'a cada clique que ouvir, como quem bate palma junto. Um ajuste só vale para todas as músicas.',
  'Tap here on each click': 'Toque aqui a cada clique', 'Start the test': 'Começar o teste', 'Delay': 'Atraso',
  'By hand: if notes reach the line before you hear them, move it right; if after, move it left.': 'À mão: se as notas chegam na linha antes de você ouvir, vá para a direita; se chegam depois, para a esquerda.',
  'Listen to the first four clicks, then tap along with the rest…': 'Ouça os quatro primeiros cliques e depois toque junto com os outros…', 'Too few taps to tell. Start again and tap on every click.': 'Poucos toques para medir. Comece de novo e toque em todos os cliques.',
  'Spot on: no delay needed.': 'Na mosca: não precisa de atraso.',
  // play screen
  'Paused': 'Pausado', 'Resume': 'Continuar', 'Restart': 'Recomeçar', 'Song list': 'Lista de músicas',
  'SCORE': 'PONTOS', 'BAND SCORE': 'PONTOS DA BANDA', 'STREAK': 'SEQUÊNCIA', 'CROWD': 'PÚBLICO', 'FAILED': 'PERDEU',
  'PERFECT': 'PERFEITO', 'GREAT': 'ÓTIMO', 'GOOD': 'BOM', '▲ EARLY': '▲ CEDO', '▼ LATE': '▼ TARDE',
  'Boost phrase!': 'Frase de Boost!', 'Boost! Double points': 'Boost! Pontos em dobro', 'Failed': 'Perdeu', 'The band failed': 'A banda perdeu', 'Sudden death': 'Morte súbita', 'Recording': 'Gravando',
  // results
  'Play again': 'Tocar de novo', 'Rematch for the room': 'Revanche para a sala', 'Save a picture': 'Salvar uma imagem', 'Loading the next song…': 'Carregando a próxima música…',
  'Full combo!': 'Combo completo!', 'Great show!': 'Que show!', 'Song complete': 'Música concluída', 'Band complete!': 'A banda terminou!', 'A tie!': 'Empate!',
  'Notes hit': 'Notas acertadas', 'Best streak': 'Maior sequência', 'Perfect': 'Perfeitas', 'Great': 'Ótimas', 'Good': 'Boas', 'Missed': 'Erradas', 'Extra presses': 'Toques a mais',
  'Timing: right on the beat': 'Tempo: bem na batida', 'By section': 'Por seção', 'click one to practise it': 'clique em uma para treinar', 'Setlist complete!': 'Setlist concluído!',
  'The setlist ends here': 'O setlist termina aqui', 'Daily song done!': 'Música do dia feita!', 'Mirror lanes': 'Faixas espelhadas', 'Hidden notes': 'Notas ocultas',
  // career
  'Career': 'Carreira', 'Achievements': 'Conquistas', 'Save a backup file': 'Salvar um arquivo de backup', 'Load a backup': 'Carregar um backup',
  "Replace this browser's progress and reload": 'Substituir o progresso deste navegador e recarregar',
  'Scores, favorites, career and settings live in this browser only. A backup file moves them to another browser or PC. Your GitHub key is never in it.': 'Pontuações, favoritas, carreira e ajustes ficam só neste navegador. Um arquivo de backup leva tudo para outro navegador ou PC. Sua chave do GitHub nunca vai junto.',
  "Practice runs don't count for scores or career.": 'Treinos não contam para a pontuação nem para a carreira.', 'Backup saved to your downloads. Load it in another browser from this same window.': 'Backup salvo nos seus downloads. Carregue em outro navegador por esta mesma janela.',
  "That file isn't a Rock stage backup.": 'Esse arquivo não é um backup do Rock stage.',
  'Songs finished': 'Músicas concluídas', 'Time on stage': 'Tempo no palco', 'Full combos': 'Combos completos', '5-star songs': 'Músicas com 5 estrelas', 'Perfect solos': 'Solos perfeitos', 'Top rank': 'Nível máximo',
  'Garage band': 'Banda de garagem', 'Bar band': 'Banda de bar', 'Club act': 'Atração de clube', 'Support act': 'Banda de abertura', 'Headliner': 'Atração principal', 'Arena act': 'Banda de arena', 'Stadium legend': 'Lenda dos estádios',
  // achievements: the name, then how to earn it
  'Opening act': 'Estreia', 'Perfect, great, good, missed': 'Perfeitas, ótimas, boas, erradas', 'Regular': 'Frequentador', 'World tour': 'Turnê mundial', 'Ten thousand notes': 'Dez mil notas', 'A hundred thousand notes': 'Cem mil notas', 'Ten hours on stage': 'Dez horas no palco',
  'On a roll': 'Embalado', 'Unstoppable': 'Imparável', 'Flawless': 'Impecável', 'Flawless ten': 'Dez impecáveis', 'Five stars': 'Cinco estrelas', 'Star collector': 'Colecionador de estrelas',
  'Shredder': 'Fritador', 'Solo artist': 'Artista solo', 'Extreme flawless': 'Extremo impecável', 'Marathon': 'Maratona', 'Metronome': 'Metrônomo', 'Bandmates': 'Parceiros de banda',
  'Battle of the bands': 'Batalha de bandas', 'Touring band': 'Banda em turnê', 'Short set': 'Set curto', 'Full show': 'Show completo', 'Song of the day': 'Música do dia', 'A week on the road': 'Uma semana na estrada',
  'Nerves of steel': 'Nervos de aço', 'Blindfolded': 'De olhos vendados', 'Mirror image': 'Imagem espelhada', 'Meme lord': 'Rei dos memes', 'Opening theme': 'Tema de abertura',
  'Encore': 'Bis', 'Comeback': 'Virada', 'Rehearsed': 'Ensaiado', 'In tune': 'Afinado', 'Collector': 'Colecionador',
  'Finish your first song': 'Termine sua primeira música', 'Finish 10 songs': 'Termine 10 músicas', 'Finish 50 songs': 'Termine 50 músicas', 'Finish 100 songs': 'Termine 100 músicas',
  'Hit 10,000 notes in all': 'Acerte 10.000 notas no total', 'Hit 100,000 notes in all': 'Acerte 100.000 notas no total', 'Play for 10 hours in all': 'Toque por 10 horas no total',
  'Reach a 100-note streak': 'Chegue a uma sequência de 100 notas', 'Reach a 500-note streak': 'Chegue a uma sequência de 500 notas', 'Full combo: every note, no extra presses': 'Combo completo: todas as notas, sem toques a mais',
  'Get 10 full combos': 'Faça 10 combos completos', 'Earn 5 stars on a song': 'Ganhe 5 estrelas numa música', 'Earn 5 stars on 25 different songs': 'Ganhe 5 estrelas em 25 músicas diferentes',
  'Hit every note of a solo': 'Acerte todas as notas de um solo', 'Play 25 perfect solos': 'Toque 25 solos perfeitos', 'Finish a song on Extreme': 'Termine uma música no Extremo', 'Full combo on Extreme': 'Combo completo no Extremo',
  'Use Boost 5 times in one song': 'Use o Boost 5 vezes numa música', 'Finish a song longer than 7 minutes': 'Termine uma música de mais de 7 minutos',
  'Finish with 90% of your hits Perfect (100 notes or more)': 'Termine com 90% dos acertos Perfeitos (100 notas ou mais)', 'Finish a co-op song with someone': 'Termine uma música em co-op com alguém',
  'Win an online versus song': 'Vença uma música no versus online', 'Finish 10 songs online': 'Termine 10 músicas online', 'Finish a setlist of 3 songs or more': 'Termine um setlist de 3 músicas ou mais',
  'Finish a setlist of 5 songs or more': 'Termine um setlist de 5 músicas ou mais', 'Complete a daily song': 'Complete uma música do dia', 'Complete the daily song 7 days in a row': 'Complete a música do dia 7 dias seguidos',
  'Finish a song in sudden death': 'Termine uma música em morte súbita', 'Earn 4 stars with hidden notes': 'Ganhe 4 estrelas com notas ocultas', 'Finish a song at 125% speed': 'Termine uma música a 125% da velocidade',
  'Earn 4 stars with mirror lanes': 'Ganhe 4 estrelas com faixas espelhadas', 'Finish 10 meme songs': 'Termine 10 músicas de meme', 'Finish 10 anime songs': 'Termine 10 músicas de anime',
  'Play the same song 5 times': 'Toque a mesma música 5 vezes', 'Earn 3 stars after the crowd nearly booed you off': 'Ganhe 3 estrelas depois de quase ser vaiado para fora do palco',
  'Hit every note of a practice run': 'Acerte todas as notas de um treino', 'Run the timing calibration test': 'Faça o teste de calibração de tempo', 'Mark 10 songs as favorites': 'Marque 10 músicas como favoritas',
  // instruments, video mode
  'Grand piano': 'Piano de cauda', 'Electric guitar': 'Guitarra elétrica', 'Acoustic guitar': 'Violão', 'Violin': 'Violino', 'Cello': 'Violoncelo', 'Electric triangle': 'Triângulo elétrico',
  'Xylophone': 'Xilofone', 'Concert harp': 'Harpa', 'Drum kit': 'Bateria',
  'Paste a YouTube video or playlist link, then add it.': 'Cole um link de vídeo ou playlist do YouTube e adicione.',
  'Recording uses all five lanes, D F J K L: hold a key for a long note. Easier levels are made from your recording.': 'A gravação usa as cinco faixas, D F J K L: segure a tecla para uma nota longa. Os níveis mais fáceis são feitos a partir da sua gravação.',
  'Hold': 'Segure', 'on a long note to bend its pitch, like a whammy bar.': 'numa nota longa para dobrar o tom, como uma alavanca de whammy.',
  // round 4: tutorial, timing, trainer, spectator, chat, stats, mastery
  'How to play': 'Como jogar', 'Skip': 'Pular', 'Show the tutorial': 'Mostrar o tutorial', 'Nice!': 'Boa!', 'Press': 'Aperte',
  'These keys are your five lanes. Press each one.': 'Estas teclas são as suas cinco faixas. Aperte cada uma.',
  'Notes fall towards the line. Press the key when a note reaches it. Hit 3.': 'As notas caem em direção à linha. Aperte a tecla quando a nota chegar nela. Acerte 3.',
  'A long note has a tail: keep the key down until the tail ends. Hold 2.': 'A nota longa tem uma cauda: segure a tecla até a cauda acabar. Segure 2.',
  'Notes side by side are a chord: press both keys together. Hit 3.': 'Notas lado a lado são um acorde: aperte as duas teclas juntas. Acerte 3.',
  'White notes fill the Boost meter. When it is full, press the Boost key for double points.': 'As notas brancas enchem o medidor de Boost. Quando encher, aperte a tecla do Boost para pontos em dobro.',
  'Keep the key down until the tail ends.': 'Segure a tecla até a cauda acabar.',
  'Speed trainer: 5% faster after every run of 95% or more': 'Treino de velocidade: 5% mais rápido a cada rodada com 95% ou mais', 'Full speed!': 'Velocidade total!',
  'Timing': 'Tempo', 'Timing strictness': 'Rigor do tempo', 'Relaxed: wider windows': 'Folgado: janelas maiores', 'Strict: narrower windows': 'Rigoroso: janelas menores',
  'Strict timing': 'Tempo rigoroso', 'Relaxed timing': 'Tempo folgado',
  "Just watch: the room's songs play here with everyone's highway, large": 'Só assistir: as músicas da sala tocam aqui com a pista de todos, em tamanho grande',
  'Room chat': 'Chat da sala', 'Say something to the room': 'Diga algo para a sala', 'watching': 'assistindo', "Friends' best:": 'Melhor dos amigos:',
  'Repository (several: put a comma between them)': 'Repositório (vários: separe com vírgula)', '👑 mastered': '👑 dominada',
  'Superfan': 'Superfã', 'Earn 5 stars on every song of a band (3 songs or more)': 'Ganhe 5 estrelas em todas as músicas de uma banda (3 músicas ou mais)',
  'Your playing': 'Seu desempenho', 'Notes hit per day, last 14 days': 'Notas acertadas por dia, últimos 14 dias', 'Notes hit out of notes played, per day': 'Notas acertadas sobre notas tocadas, por dia',
  'Most played songs': 'Músicas mais tocadas', 'Notes hit by genre': 'Notas acertadas por gênero', 'Finish a song and your charts start here.': 'Termine uma música e seus gráficos começam aqui.',
  // daily goals
  'earn 4 stars or more': 'ganhe 4 estrelas ou mais', 'hit 90% of the notes': 'acerte 90% das notas', 'finish with 10 misses or fewer': 'termine com 10 erros ou menos'
};

// ---------- Texts with a name or a number in them. T(x) puts a captured piece through the table. ----------
const T = x => tx(x);
const plural = (n, one, many) => `${n} ${+n === 1 ? one : many}`;
const PATTERNS = [
  [/^(\d+) of (\d+) songs$/, '$1 de $2 músicas'], [/^(\d+) songs?$/, (m, n) => plural(n, 'música', 'músicas')],
  [/^(\d+)% (faster|slower)$/, (m, n, w) => `${n}% mais ${w === 'faster' ? 'rápido' : 'lento'}`], [/^(\d+)% speed$/, '$1% de velocidade'],
  [/^(\d{4})s$/, 'Anos $1'], [/^(.+) \((\d+)\)$/, (m, a, n) => `${T(a)} (${n})`],
  [/^Today's song: (.+)\. Goal: (.+?)\.(?: Streak: (\d+) days?\.)?$/, (m, s, g, n) => `Música de hoje: ${s}. Meta: ${T(g)}.${n ? ` Sequência: ${plural(n, 'dia', 'dias')}.` : ''}`],
  [/^Setlist · (\d+) songs? · (.+)$/, (m, n, t) => `Setlist · ${plural(n, 'música', 'músicas')} · ${t}`], [/^Setlist · song (\d+) of (\d+)$/, 'Setlist · música $1 de $2'],
  [/^Next song \((\d+) of (\d+)\)$/, 'Próxima música ($1 de $2)'], [/^Remove (.+) from the setlist$/, 'Remover $1 do setlist'],
  [/^chart by (.+)$/, 'chart de $1'], [/^parts: (.+)$/, (m, p) => 'partes: ' + p.split(', ').map(T).join(', ')], [/^key of (.+)$/, 'tom de $1'],
  [/^Clone Hero chart, with the song's own audio$/, 'Chart do Clone Hero, com o áudio da própria música'], [/^Clone Hero chart$/, 'Chart do Clone Hero'],
  [/^Your last (\d+) runs: (\d+)% →$/, 'Suas últimas $1 partidas: $2% →'], [/^Difficulty (\d) of 5$/, 'Dificuldade $1 de 5'],
  [/^Getting the band ready… (\d+) of (\d+) instruments$/, 'Preparando a banda… $1 de $2 instrumentos'],
  [/^Some of this song's tracks didn't load \((.+)\)\. Pick the song again to retry\.$/, 'Algumas faixas desta música não carregaram ($1). Escolha a música de novo para tentar.'],
  [/^Keys: (.+) \(or tap the lanes\)$/, 'Teclas: $1 (ou toque nas faixas)'], [/^(.+): boost$/, '$1: boost'], [/^(.+): pause$/, '$1: pausa'], [/^(.+) pauses$/, '$1 pausa'],
  [/^change them in Controls$/, 'troque em Controles'], [/^Player (\d): (.+), boost (.+)$/, 'Jogador $1: $2, boost $3'], [/^1 2 3 4 send (.+) to the room$/, '1 2 3 4 mandam $1 para a sala'],
  [/^Lane (\d)$/, 'Faixa $1'], [/^Connected: (\d+) songs from (.+?)\. Pick one in the list; its audio streams when you play it\.(?: Not loaded: (.+))?$/, (m, n, r, bad) => `Conectado: ${n} músicas de ${r}. Escolha uma na lista; o áudio é transmitido quando você toca.${bad ? ' Não carregou: ' + bad : ''}`],
  [/^Lesson (\d) of (\d)$/, 'Lição $1 de $2'], [/^Faster: (\d+)%$/, 'Mais rápido: $1%'], [/^(\d+) of (\d+) with 5 stars$/, '$1 de $2 com 5 estrelas'],
  [/^(Notes hit per day, last 14 days|Notes hit out of notes played, per day|Most played songs|Notes hit by genre): (.+)$/, (m, a, b) => `${T(a)}: ${b}`],[/^Connected: (\d+) songs from (.+)\. Pick one in the list; its audio streams when you play it\.$/, 'Conectado: $1 músicas de $2. Escolha uma na lista; o áudio é transmitido quando você toca.'],
  [/^Connected: (.+)$/, 'Conectado: $1'], [/^(\d+) of (\d+) taps$/, '$1 de $2 toques'],
  [/^Your taps landed (\d+) ms (after|before) the clicks, so the delay is now (-?\d+) ms\. Play a song to feel it; run the test again any time\.$/, (m, n, w, d) => `Seus toques caíram ${n} ms ${w === 'after' ? 'depois' : 'antes'} dos cliques, então o atraso agora é de ${d} ms. Toque uma música para sentir; refaça o teste quando quiser.`],
  [/^In room (.+)\. Pick a song and start it for everyone\.$/, 'Na sala $1. Escolha uma música e comece para todos.'],
  [/^Pick a nickname and a room code, then join\. Up to (\d) players who join the same code play against each other\.$/, 'Escolha um apelido e um código de sala e entre. Até $1 jogadores com o mesmo código jogam uns contra os outros.'],
  [/^That room already has (\d) players\. Try another code\.$/, 'Essa sala já tem $1 jogadores. Tente outro código.'], [/^Copy this link for your friends: (.+)$/, 'Copie este link para seus amigos: $1'],
  [/^(.+) picked a song this page doesn't have\. Open the same song library first\.$/, '$1 escolheu uma música que esta página não tem. Abra a mesma biblioteca de músicas primeiro.'],
  [/^(.+) picked (.+)\. Loading it…$/, '$1 escolheu $2. Carregando…'], [/^Ready\. Waiting for everyone to load (.+)…$/, 'Pronto. Esperando todos carregarem $1…'],
  [/^(.+) started (.+?)( \(co-op\))?…$/, (m, a, b, c) => `${a} começou ${b}${c ? ' (co-op)' : ''}…`], [/^(.+) \(you\)$/, '$1 (você)'], [/^Band · (.+)$/, 'Banda · $1'],
  [/^(\d+)\. (.+?)( \(you\))? — (.+)$/, (m, n, a, y, r) => `${n}. ${a}${y ? ' (você)' : ''} — ${r}`], [/^(\d+)% · streak (\d+)$/, '$1% · sequência $2'],
  [/^(.+) · Practice at (\d+)%$/, '$1 · Treino a $2%'], [/^(.+) · Watching$/, '$1 · Assistindo'], [/^(.+) · 2 players$/, '$1 · 2 jogadores'], [/^Recording · (.+)$/, 'Gravando · $1'],
  [/^Last run: (\d+)% · best (\d+)%$/, 'Última: $1% · melhor $2%'], [/^(\d+) note streak!$/, 'Sequência de $1 notas!'], [/^×(\d) multiplier!$/, 'Multiplicador ×$1!'],
  [/^Boost ready! Press (.+)$/, 'Boost pronto! Aperte $1'], [/^Player (\d) · (.+) · (.+)$/, (m, n, a, b) => `Jogador ${n} · ${T(a)} · ${T(b)}`],
  [/^Song failed at (\d+)%$/, 'Música perdida em $1%'], [/^The band failed at (\d+)%$/, 'A banda perdeu em $1%'], [/^Player (\d) wins!$/, 'Jogador $1 venceu!'], [/^Band score (.+)$/, 'Pontos da banda $1'],
  [/^new best$/, 'novo recorde'], [/^Timing: (\d+) ms (early|late) on average(.*)$/, (m, n, w, rest) => `Tempo: ${n} ms ${w === 'early' ? 'adiantado' : 'atrasado'} em média${rest ? '. Se toda música parece assim, corrija de uma vez na Calibração de tempo, no menu.' : ''}`],
  [/^Achievement unlocked: (.+)$/, (m, a) => `Conquista liberada: ${T(a)}`], [/^Streak: (\d+) days?$/, (m, n) => `Sequência: ${plural(n, 'dia', 'dias')}`],
  [/^New rank: (.+)$/, (m, a) => `Novo nível: ${T(a)}`], [/^(.+) XP to (.+)$/, (m, x, a) => `${x} XP para ${T(a)}`],
  [/^([\d.,]+) of ([\d.,]+)$/, '$1 de $2'], [/^Unlocked (.+)$/, 'Liberada em $1'], [/^Total: (.+)$/, 'Total: $1'],
  [/^This backup(?: from (.+?))? holds (\d+) saved items\. Loading it replaces the scores and settings in this browser\.$/, (m, d, n) => `Este backup${d ? ' de ' + d : ''} tem ${n} itens salvos. Carregar substitui as pontuações e os ajustes deste navegador.`],
  [/^Loading your songs from GitHub…$/, 'Carregando suas músicas do GitHub…'], [/^Type the repository \(owner\/name\) and your key\.$/, 'Digite o repositório (dono/nome) e a sua chave.'],
  [/^Couldn't load your GitHub songs right now: (.+)$/, 'Não deu para carregar suas músicas do GitHub agora: $1'], [/^This browser forgot your key\. Songs already listed stay until you reload\.$/, 'Este navegador esqueceu sua chave. As músicas já listadas ficam até você recarregar.'],
  [/^(\d+)% of the notes$/, '$1% das notas'], [/^best streak (\d+)$/, 'maior sequência $1'], [/^streak (\d+)$/, 'sequência $1']
];

// ---------- The translator ----------
const cache = new Map(), outs = new Set(), miss = new Set();
const norm = s => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/–/g, '-');
function one(key) {
  const k = norm(key);
  if (DICT[k] !== undefined) return DICT[k];
  for (const [re, to] of PATTERNS) if (re.test(k)) return k.replace(re, to);
  return undefined;
}
function tx(s) {
  if (lang !== 'pt' || typeof s !== 'string') return s;
  const key = s.trim();
  if (!key || !/[A-Za-z]{2}/.test(key) || outs.has(key)) return s;
  let out = cache.get(key);
  if (out === undefined) {
    out = one(key);
    // "a · b · c": each piece on its own (a song title among them simply stays as it is)
    if (out === undefined && key.includes(' · ')) { const parts = key.split(' · ').map(p => one(p) ?? p); if (parts.join(' · ') !== key) out = parts.join(' · '); }
    if (out === undefined) { out = key; miss.add(key); }
    if (cache.size > 6000) { cache.clear(); outs.clear(); }
    cache.set(key, out); outs.add(out);
  }
  return out === key ? s : s.replace(key, out);
}

// ---------- The page: translate what is there, then whatever the game writes later ----------
const ATTRS = ['aria-label', 'placeholder', 'title'];
const raw = el => !el || el.closest('[data-raw], script, style, kbd');
function text(n) { if (raw(n.parentElement)) return; const v = n.nodeValue, t = tx(v); if (t !== v) n.nodeValue = t; }
function attrs(el) { if (raw(el)) return; for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const t = tx(v); if (t !== v) el.setAttribute(a, t); } } }
function walk(root) {
  if (root.nodeType === 3) { text(root); return; }
  if (root.nodeType !== 1) return;
  attrs(root);
  for (const el of root.querySelectorAll('[aria-label], [placeholder], [title]')) attrs(el);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) text(n);
}
function start(root) {
  if (lang !== 'pt' || !root) return;
  document.documentElement.lang = 'pt-BR';
  walk(root);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attrs(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(root, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS});
}
window.RockLang = {lang, tx, start, missed: () => [...miss]};
}
