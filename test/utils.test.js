const test = require("node:test");
const assert = require("node:assert/strict");
const { PermissionFlagsBits } = require("discord.js");
const { canManageStaff, getUserId, parseDuration } = require("../src/utils");

test("parseDuration accepts supported units and rejects invalid or unsafe values", () => {
  assert.equal(parseDuration("30m"), 1_800_000);
  assert.equal(parseDuration("2H"), 7_200_000);
  assert.equal(parseDuration("1d"), 86_400_000);
  assert.equal(parseDuration("0m"), null);
  assert.equal(parseDuration("1w"), null);
  assert.equal(parseDuration("9007199254740991d"), null);
});

test("getUserId accepts Discord IDs and user mentions only", () => {
  assert.equal(getUserId("12345678901234567"), "12345678901234567");
  assert.equal(getUserId("<@12345678901234567>"), "12345678901234567");
  assert.equal(getUserId("<@!12345678901234567>"), "12345678901234567");
  assert.equal(getUserId("not-an-id"), null);
  assert.equal(getUserId("1234"), null);
});

test("staff management accepts Manage Server or the configured staff role", () => {
  const staff = { permissions: { has: permission => permission === PermissionFlagsBits.ManageGuild }, roles: { cache: new Map() } };
  const roleStaff = { permissions: { has: () => false }, roles: { cache: new Map([["staff-role", {}]]) } };
  const member = { permissions: { has: () => false }, roles: { cache: new Map() } };
  assert.equal(canManageStaff(staff, "staff-role"), true);
  assert.equal(canManageStaff(roleStaff, "staff-role"), true);
  assert.equal(canManageStaff(member, "staff-role"), false);
});
