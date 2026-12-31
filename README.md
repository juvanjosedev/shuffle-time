# Destino Embaralhado

Extensão para o [Owlbear Rodeo](https://www.owlbear.rodeo) 2.0: o mestre escolhe recompensas,
as cartas se embaralham e cada jogador pega uma.

## Instalar

No seu perfil do Owlbear Rodeo, adicione a extensão com este link e ative-a na sala:

    https://juvanjosedev.github.io/shuffle-time/manifest.json

## Como funciona

1. O mestre escreve as recompensas (texto do centro e de baixo) e marca quais vão para a mesa.
2. Escolhe de 2 a 6 cartas e a velocidade, e clica em **Iniciar rodada**.
3. As cartas aparecem abertas; ao clicar em **Embaralhar**, elas viram e trocam de lugar.
4. Cada jogador pega uma carta. No fim, as que sobraram são mostradas.

Em **Quantas cartas**, o mestre define quantas cada jogador pode pegar. Em **Quem escolhe**, ele
pode deixar só um jogador pegar carta. Nesse caso a rodada fica
aberta para ele passar a vez a outra pessoa ou encerrar.

No painel, o **Histórico** mostra ao mestre quem pegou o quê; cada jogador vê as cartas que ele
pegou. Cada navegador guarda o seu histórico, por sala.

O mestre precisa estar na sala. As recompensas ficam salvas no navegador dele. Como as trocas
são reais, quem inspecionar o código da página consegue descobrir as posições.

## Desenvolver

    npm install
    npm run dev

Abra `http://localhost:5173/demo.html`. Cada envio para a branch `main` publica o site.
