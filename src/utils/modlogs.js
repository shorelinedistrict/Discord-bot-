function addModLog(db, record) {
  db.modlogs ||= [];
  db.modlogs.push({
    guildId: record.guildId,
    userId: record.userId,
    action: record.action,
    reason: record.reason,
    moderator: record.moderator,
    moderatorId: record.moderatorId,
    at: record.at || new Date().toISOString()
  });
  if (db.modlogs.length > 500) db.modlogs = db.modlogs.slice(-500);
}

module.exports = { addModLog };
