import net from 'node:net';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'ipcheck',
    aliases: ['isip'],
    usage: 'ipcheck <ipAddress>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Validate IPv4/IPv6 format and identify private/loopback ranges.',
  },
  async execute({ args, displayPrefix, reply }) {
    const ip = (args[0] || '').trim();
    if (!ip) return reply(`Usage: ${displayPrefix}ipcheck 192.168.1.1`);
    const ver = net.isIP(ip);
    if (ver === 0) return reply(`${SYMBOLS.cross} "${ip}" is not a valid IP address.`);
    let scope = 'Public / Global';
    if (ver === 4) {
      if (ip.startsWith('127.')) scope = 'Loopback';
      else if (ip.startsWith('10.') || ip.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)) scope = 'Private (LAN)';
    } else if (ip === '::1') scope = 'Loopback';
    return reply(buildCard({ title: `🌐 ${toSansBold('IP CHECK')}`, body: [`Address: ${ip}`, `Version: IPv${ver}`, `Range: ${scope}`] }));
  },
};
