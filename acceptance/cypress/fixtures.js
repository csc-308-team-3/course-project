/* global cy, expect */

export function api(method, path, body) {
  return cy.request({ method, url: `http://localhost:3000${path}`, body });
}

export function register(name) {
  return api('POST', '/auth/register', {
    name,
    email: `acceptance-${crypto.randomUUID()}@example.test`,
    password: crypto.randomUUID(),
  }).then(({ status, body }) => {
    expect(status).to.equal(201);
    return api('GET', '/auth/session').then(({ body: session }) => {
      expect(session.user).to.include({ id: body.user.id, householdId: null });
      return session.user;
    });
  });
}

export function createHousehold(name) {
  return register('Household owner').then((owner) =>
    api('POST', '/api/households', { name }).then(({ status, body }) => {
      expect(status).to.equal(201);
      return { owner, household: body.household };
    }),
  );
}

export function createChore(householdId, { title, assigneeId, dueDate }) {
  return api('POST', `/api/households/${householdId}/chores`, {
    title,
    assigneeId,
    dueDate,
    dueTime: '18:00',
    category: 'Kitchen',
    instructions: 'Wash and dry the dishes.',
    estimatedDuration: 15,
    recurrenceFrequency: 'one-time',
  });
}
