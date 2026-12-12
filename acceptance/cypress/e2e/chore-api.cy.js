/* global describe, it, expect */

import { api, createChore, createHousehold } from '../fixtures.js';

describe('Chore API acceptance', () => {
  it('GET returns only assignments for the selected week', () => {
    createHousehold('Board API household').then(({ household, owner }) => {
      const weekStart = '2030-01-07';
      const title = 'Wash dishes this week';
      const boardPath = `/api/households/${household.id}/chore-board?weekStart=${weekStart}`;

      createChore(household.id, {
        title: 'Wash dishes next week',
        assigneeId: owner.id,
        dueDate: '2030-01-14',
      });
      createChore(household.id, {
        title,
        assigneeId: owner.id,
        dueDate: weekStart,
      }).then(({ body: { instance } }) => {
        api('GET', boardPath).then(({ status, body }) => {
          expect(status).to.equal(200);
          expect(body).to.include({
            householdId: household.id,
            weekStart,
            weekEnd: '2030-01-13',
          });
          expect(body.roommates).to.have.length(1);
          const [roommate] = body.roommates;
          expect(roommate).to.include({ id: owner.id, name: owner.name });
          expect(Object.values(roommate.chores).flat()).to.deep.equal([
            { id: instance.id, title, category: 'Kitchen', dueDate: weekStart },
          ]);
        });
      });
    });
  });

  it('POST creates a one-time chore and persists its assignment', () => {
    createHousehold('Chore creation household').then(({ household, owner }) => {
      const payload = {
        title: 'Wash dinner dishes',
        assigneeId: owner.id,
        dueDate: '2030-01-08',
      };

      createChore(household.id, payload).then(
        ({ status, body: { chore, instance } }) => {
          expect(status).to.equal(201);
          expect(chore.id).to.be.a('string').with.length(36);
          expect(instance.id).to.be.a('string').with.length(36);
          expect(chore.title).to.equal(payload.title);
          const assignment = {
            choreId: chore.id,
            assigneeId: payload.assigneeId,
            dueDate: payload.dueDate,
          };
          expect(instance).to.include(assignment);

          api(
            'GET',
            `/api/households/${household.id}/chore-instances/${instance.id}`,
          ).then(({ status, body }) => {
            expect(status).to.equal(200);
            expect(body.chore).to.include({
              ...assignment,
              instanceId: instance.id,
              title: payload.title,
              recurrenceFrequency: 'one-time',
            });
          });
        },
      );
    });
  });
});
