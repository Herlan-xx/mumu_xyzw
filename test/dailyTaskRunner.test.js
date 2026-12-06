import assert from "node:assert/strict";
import { test } from "node:test";
import { DailyTaskRunner } from "../src/utils/dailyTaskRunner.js";

function fixture(progress = {}) {
  const calls = [];
  const role = {
    dailyTask: {
      complete: {
        1: -1,
        2: -1,
        3: -1,
        4: -1,
        5: -1,
        6: -1,
        7: -1,
        12: -1,
        13: -1,
        14: -1,
        ...progress,
      },
    },
    statistics: {},
    statisticsTime: {},
  };
  const store = {
    async sendGetRoleInfo() {
      calls.push({ cmd: "role_getroleinfo" });
      return { role: structuredClone(role) };
    },
    async sendMessageWithPromise(_id, cmd, params) {
      calls.push({ cmd, params });
      if (cmd === "presetteam_getinfo") {
        return { presetTeamInfo: { useTeamId: 1 } };
      }
      if (cmd === "system_buygold") {
        role.dailyTask.complete[6] = (role.dailyTask.complete[6] || 0) + 1;
      }
      return {};
    },
  };
  return {
    role,
    calls,
    store,
    runner: () =>
      new DailyTaskRunner(store, { commandDelay: 0, taskDelay: 0 }),
  };
}

const settings = {
  arenaFormation: 1,
  bossFormation: 1,
  payRecruit: false,
  claimHangUp: false,
  openBox: false,
  arenaEnable: false,
  claimBottle: false,
  claimEmail: false,
  blackMarketPurchase: false,
  bossTimes: 0,
};

test("local runner skips already claimed buy-gold and returns incomplete 0", async () => {
  const f = fixture();
  const result = await f.runner().run("account-a", {}, settings);
  assert.equal(result.incomplete, 0);
  assert.equal(
    f.calls.filter((c) => c.cmd === "system_buygold").length,
    0,
  );
});

test("local runner executes remaining buy-gold without CDN config", async () => {
  const f = fixture({ 6: 2 });
  await f.runner().run("account-a", {}, settings);
  assert.ok(f.calls.some((c) => c.cmd === "system_buygold"));
  assert.ok(f.calls.some((c) => c.cmd === "role_getroleinfo"));
});

test("shouldStop ends the round early", async () => {
  const f = fixture({
    2: 0,
    3: 0,
    4: 0,
    6: 0,
    7: 0,
    12: 0,
    13: 0,
    14: 0,
  });
  let stop = false;
  const result = await f.runner().run(
    "account-a",
    {
      shouldStop: () => stop,
      onLog: () => {
        stop = true;
      },
    },
    { ...settings, openBox: true, payRecruit: true },
  );
  assert.equal(result.stopped, true);
  assert.ok(result.incomplete > 0);
});
