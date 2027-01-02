function nextCaseNumber(db, guildId, category) {
  db.caseCounters ||= {};
  const key = `${guildId}:${category}`;
  let highest = Number.isSafeInteger(db.caseCounters[key]) ? db.caseCounters[key] : 0;

  const collectionName = category === "promotion" ? "promotions" : "infractions";
  const records = db[collectionName] || {};
  for (const [recordKey, entries] of Object.entries(records)) {
    if (!recordKey.startsWith(`${guildId}:`) || !Array.isArray(entries)) continue;
    for (let index = 0; index < entries.length; index++) {
      const value = Number(entries[index]?.caseNumber);
      highest = Math.max(highest, Number.isSafeInteger(value) ? value : index + 1);
    }
  }

  db.caseCounters[key] = highest + 1;
  return db.caseCounters[key];
}

module.exports = { nextCaseNumber };
