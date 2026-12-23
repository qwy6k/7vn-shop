require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { Client, GatewayIntentBits, PermissionsBitField, ChannelType, MessageFlags } = require('discord.js');

const MENSAGEM = '# # *PRODUTOS ON , 100% CONFIÁVEL*
*PAGOU? = RECEBEU* 📦
||@everyone @here||';
    
const INTERVALO = 15 * 60 * 1000;
const ROLE_ID = process.env.OFERTAS_ROLE_ID || '1488180990793875557';
const GUILD_ID = process.env.GUILD_ID;
const CATEGORIAS = new Set(['1559729687410774106', '1488173717522485268', '1559729460272697344']);
const ATIVO = process.env.PUBLICAR_ATIVO === 'true';
const CANAL_AVISO = process.env.OFERTAS_CANAL_AVISO || '';
const ARQUIVO = process.env.DATA_FILE || '/data/mensagens.json';
const CAMPANHA = process.env.OFERTAS_CAMPANHA?.trim() || 'produtos-on-v1';
const NOTIFICAR = process.env.OFERTAS_OPT_IN_CONFIRMADO === 'true';
const ID = /^\d{17,20}$/;
if (!process.env.TOKEN || !ID.test(GUILD_ID || '') || !ID.test(ROLE_ID)
    || (CANAL_AVISO && !ID.test(CANAL_AVISO))) {
  console.error('Configure TOKEN, GUILD_ID e OFERTAS_ROLE_ID.');
  process.exit(1);
}
fs.mkdirSync(path.dirname(path.resolve(ARQUIVO)), {recursive: true});
const client = new Client({intents: [GatewayIntentBits.Guilds], allowedMentions: {parse: []}});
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
    const cargo = await guild.roles.fetch(ROLE_ID);
    if (!cargo || cargo.id === guild.id) throw new Error('Cargo de ofertas inválido.');
    const conteudo = MENSAGEM;
    const silencio = {parse: [], roles: [], users: [], repliedUser: false};
    const canais = (await guild.channels.fetch())
      .filter(c => c?.type === ChannelType.GuildText && CATEGORIAS.has(c.parentId));
    console.log('Canais elegíveis:', canais.map(c => c.name + ' (' + c.id + ')').join(', '));
    if (!ATIVO) {
      console.log('Prévia: nenhuma mensagem enviada. Configure PUBLICAR_ATIVO=true para iniciar.');
      return;
    }
    for (const canalId of canais.keys()) {
      try {
        const canal = await guild.channels.fetch(canalId);
        const permissoes = canal?.permissionsFor(client.user);
        if (!canal?.isTextBased() || !canal?.messages || !permissoes?.has([
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory
        ]) || canal.type !== ChannelType.GuildText || !CATEGORIAS.has(canal.parentId)) continue;
        const estado = dados._estado || (dados._estado = {});
        const registro = estado[canalId] || (estado[canalId] = {});
        // Não publicar duplicatas se uma substituição anterior ainda precisa ser concluída.
        if (registro.remover) {
          try {
            const pendente = await canal.messages.fetch({message: registro.remover, force: true});
            if (pendente.author.id === client.user.id) await pendente.delete();
          } catch (err) { if (Number(err.code) !== 10008) throw err; }
          delete registro.remover;
          salvar();
        }
        if (Date.now() - (registro.ultimaPublicacao || 0) < INTERVALO) continue;
        let antiga = null;
        if (dados[canalId]) {
          try { antiga = await canal.messages.fetch({message: dados[canalId], force: true}); }
          catch (err) { if (Number(err.code) !== 10008) throw err; }
        }
        if (antiga && antiga.author.id !== client.user.id) {
          console.error('Mensagem anterior pertence a outro autor; canal ignorado:', canalId);
          continue;
        }
        // Pings só para um cargo voluntário, em um canal, uma vez por campanha.
        // Reservar no disco antes do envio evita novos pings após reinicializações.
        const notificacoes = dados._notificacoes || (dados._notificacoes = {});
        const deveNotificar = NOTIFICAR && canalId === CANAL_AVISO &&
          !Object.prototype.hasOwnProperty.call(notificacoes, CAMPANHA);
        let notificarAgora = deveNotificar && (cargo.mentionable ||
          permissoes.has(PermissionsBitField.Flags.MentionEveryone));
        if (notificarAgora) {
          notificacoes[CAMPANHA] = new Date().toISOString();
          salvar();
        }
        // Envio periódico silencioso. A menção do cargo só é habilitada uma vez por campanha.
        const nova = await canal.send({
          content: notificarAgora ? conteudo + '\n<@&' + cargo.id + '>' : conteudo,
          allowedMentions: notificarAgora ? {...silencio, roles: [cargo.id]} : silencio,
          ...(notificarAgora ? {} : {flags: MessageFlags.SuppressNotifications})
        });
        dados[canalId] = nova.id;
        registro.ultimaPublicacao = Date.now();
        if (antiga) registro.remover = antiga.id;
        salvar();
        if (antiga) {
          await antiga.delete();
          delete registro.remover;
          salvar();
        }
      } catch (erro) {
        console.error('Erro no canal ' + canalId + ':', erro.message);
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
