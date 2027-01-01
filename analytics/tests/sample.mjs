export const STATUS = `# Status: feature-price
Flow version: 7fbecc8
Result: 8 of 9 requirements proven

| Id | Status | Start | Began | Ended | Reverts | Corrections | Size | Note |
|---|---|---|---|---|---|---|---|---|
| Brief | done | | 2026-12-30 09:00 | 2026-12-30 10:00 | | | | |
| Plan | done | | 2026-12-30 10:00 | 2026-12-31 09:30 | | | | |
| Adventure | done | | 2026-12-31 10:00 | 2026-12-31 12:00 | | | | |
| M1 | done | | 2026-12-31 10:00 | 2026-12-31 11:05 | | | 8 files, 240 lines | |
| M1.1 | done | | 2026-12-31 10:00 | 2026-12-31 10:27 | 0 | 0 | | |
| M1.2 | done | | 2026-12-31 10:28 | 2026-12-31 10:50 | 0 | 1 | | |
| M2 | done | | 2026-12-31 11:05 | 2026-12-31 12:00 | | | 4 files, 100 lines | |
| M2.1 | done | | 2026-12-31 11:05 | 2026-12-31 11:15 | 0 | 0 | | |
| M2.2 | done | | 2026-12-31 11:15 | 2026-12-31 11:19 | 0 | 0 | | |

## Missed
| Id | What | Kind | Made in | Found in | Stage | Should be caught in | Found at | Fixed at |
|---|---|---|---|---|---|---|---|---|
| X1 | Test reads the wrong row | only tests | M1.1 | card | same battle | coder | 2026-12-31 10:10 | 2026-12-31 10:14 |
| X2 | Empty price is saved as 0 | app | M1.1 | card | same battle | card | 2026-12-31 10:20 | 2026-12-31 10:26 |
| X3 | Error text is missing | app | M1.2 | check | same battle | coder | 2026-12-31 10:40 | 2026-12-31 10:48 |
| X4 | No test for an empty list | only tests | M1.2 | audit | end of mission | coder | 2026-12-31 10:55 | 2026-12-31 11:03 |
| X5 | Receipt was forgotten | app | plan | audit | end of adventure | plan | 2026-12-31 11:20 | 2026-12-31 11:32 |
| X6 | Wrong total with a discount | app | M1.1 | audit | end of adventure | coder | 2026-12-31 11:35 | 2026-12-31 11:53 |

## Questions
| Id | Battle | Question | Asked by | Answered by | Asked at | Answered at |
|---|---|---|---|---|---|---|
| Q1 | M1.2 | Show the error below the field? | coder | user | 2026-12-31 10:30 | 2026-12-31 10:33 |
| Q2 | M1.1 | Which helper? | coder | code | 2026-12-31 10:02 | 2026-12-31 10:04 |

## Audits
| Audit | Findings | True | Fixed |
|---|---|---|---|
| M1: code, over-engineering and tests | 4 | 3 | 1 |
| M2: code, over-engineering and tests | 2 | 1 | 1 |
| M1: security | 1 | 0 | 0 |
`;

export const at = (time, day = '2026-12-31') => new Date(`${day}T${time}`).toISOString();

export function agentRun({ title = '', works = [], kind = 'build', misses = [], usd = 1, written = 1000, began = '10:00', ended = '10:10', model = 'coder-model' }) {
  return {
    source: `agent-${title || [...works, kind, ...misses].join('-')}`,
    who: 'agent',
    title,
    works,
    kind,
    misses,
    model,
    effort: 'medium',
    tokens: { new: 2000, readAgain: 7000, written },
    usd,
    began: at(began),
    ended: at(ended),
    workMin: 10,
    waitMin: 0,
  };
}

export const mainRun = (run) => ({ ...agentRun({ model: 'main-model', ...run }), source: 'session', who: 'main', workMin: null, waitMin: null });
