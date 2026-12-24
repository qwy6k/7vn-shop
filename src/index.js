require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { Client, GatewayIntentBits, PermissionsBitField, ChannelType } = require('discord.js');

const MENSAGEM = '# *PRODUTOS ON , 100% CONFIÁVEL*\n\n*PAGOU? = RECEBEU* 📦\n\n@everyone';
const INTERVALO = 15 * 60 * 1000;
const GUILD_ID = process.env.GUILD_ID;
const CATEGORIAS = new Set([
  '1559729687410774106',
  '1488173717522485268',
  '1559729460272697344'
]);
const ATIVO = process.env.PUBLICAR_ATIVO === 'true';
const ARQUIVO = process.env.DATA_FILE || '/data/mensagens.json';
const ID = /^\d{17,20}$/;

if (!process.env.TOKEN || !ID.test(GUILD_ID || '')) {
  console.error('Configure TOKEN e GUILD_ID.');
  process.exit(1);
}

fs.mkdirSync(path.dirname(path.resolve(ARQUIVO)), { recursive: true });

// include everyone de verdade nas menções permitidas
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  allowedMentions: { parse: ['everyone'] }
});

let dados;
try {
  dados = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error('Formato inválido');
} catch (erro) {
  if (erro.code !== 'ENOENT') {
    console.error('Não foi possível ler o registro persistente; nenhuma publicação será realizada.');
    process.exit(1);
  }
  dados = {};
}

function salvar() {
  const temporario = ARQUIVO + '.tmp';
  fs.writeFileSync(temporario, JSON.stringify(dados, null, 2));
  fs.renameSync(temporario, ARQUIVO);
}

let executando = false;

async function publicar() {
  if (executando) return;
  executando = true;
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const todos = await guild.channels.fetch();

    // filtra: canais de texto cujo parentId é uma das 3 categorias
    const canais = todos.filter(
      c => c?.type === ChannelType.GuildText && CATEGORIAS.has(c.parentId)
    );

    console.log('Canais elegíveis:', canais.map(c => c.name + ' (' + c.id + ')').join(', '));

    if (!ATIVO) {
      console.log('Prévia: nenhuma mensagem enviada. Configure PUBLICAR_ATIVO=true para iniciar.');
      return;
    }

    for (const canal of canais.values()) {
      try {
        const permissoes = canal.permissionsFor(client.user);
        if (!canal.isTextBased() || !canal.messages || !permissoes?.has([
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
         PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.ManageMessages
        ])) continue;

        const estado = dados._estado || (dados._estado = {});
        const registro = estado[canal.id] || (estado[canal.id] = {});

        // remove pendência anterior se ainda existir
        if (registro.remover) {
          try {
            const pendente = await canal.messages.fetch({ message: registro.remover, force: true });
            if (pendente.author.id === client.user.id) await pendente.delete();
          } catch (err) { if (Number(err.code) !== 10008) throw err; }
          delete registro.remover;
          salvar();
        }

        // puxa mensagem antiga do bot nesse canal
        let antiga = null;
        if (dados[canal.id]) {
          try { antiga = await canal.messages.fetch({ message: dados[canal.id], force: true }); }
          catch (err) { if (Number(err.code) !== 10008) throw err; }
        }
        if (antiga && antiga.author.id !== client.user.id) {
          console.error('Mensagem anterior pertence a outro autor; canal ignorado:', canal.id);
          continue;
        }

        // envia mensagem mencionando @everyone de verdade
        const nova = await canal.send({
          content: MENSAGEM,
          allowedMentions: { parse: ['everyone'] }
        });

        dados[canal.id] = nova.id;
        registro.ultimaPublicacao = Date.now();
        if (antiga) registro.remover = antiga.id;
        salvar();

        if (antiga) {
          await antiga.delete();
          delete registro.remover;
          salvar();
        }
      } catch (erro) {
        console.error('Erro no canal ' + canal.id + ':', erro.message);
      }
    }
  } catch (erro) {
    console.error('Erro na atualização:', erro.message);
  } finally {
    executando = false;
  }
}

client.once('ready', async () => {
  console.log('Bot conectado: ' + client.user.tag);
  await publicar();
  setInterval(publicar, INTERVALO);
});

client.on('error', erro => console.error('Erro Discord:', erro.message));

client.login(process.env.TOKEN).catch(erro => {
  console.error('Falha no login:', erro.message);
  process.exitCode = 1;
});
