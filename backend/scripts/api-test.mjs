// Usage: start the API on a freshly seeded database, then run: npm run test:api
// (BASE can be changed with the API_URL env variable)
const BASE = process.env.API_URL || 'http://localhost:3000';
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ok   ', name); }
  else { fail++; console.log('  FAIL ', name, extra); }
};
async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, body: json };
}
const login = async (email, password) => (await call('POST', '/auth/login', null, { email, password }));

console.log('# 1 Register');
const suffix = Date.now();
let r = await call('POST', '/auth/register', null, { name: 'New Person', email: `new${suffix}@example.com`, password: 'Password123', confirmPassword: 'Password123' });
check('register 201, role USER, no hash', r.status === 201 && r.body.role === 'USER' && !('passwordHash' in r.body) && !('password_hash' in r.body), JSON.stringify(r));
const newEmail = `new${suffix}@example.com`;
r = await call('POST', '/auth/register', null, { name: 'Dup', email: newEmail.toUpperCase(), password: 'Password123', confirmPassword: 'Password123' });
check('duplicate email (case-insensitive) -> 409', r.status === 409, JSON.stringify(r));
r = await call('POST', '/auth/register', null, { name: 'X', email: 'x@example.com', password: 'Password123', confirmPassword: 'different' });
check('password mismatch -> 400', r.status === 400);
r = await call('POST', '/auth/register', null, { name: 'X', email: 'x@example.com', password: 'short', confirmPassword: 'short' });
check('password < 8 -> 400', r.status === 400);
r = await call('POST', '/auth/register', null, { name: 'X', email: 'x@example.com', password: 'Password123', confirmPassword: 'Password123', role: 'ADMIN' });
check('role in body is rejected -> 400', r.status === 400);

console.log('# 2 Login / JWT');
const admin = await login('admin@example.com', 'AdminPass123!');
const u1 = await login('user@example.com', 'UserPass123!');
const u2 = await login('user2@example.com', 'UserPass123!');
const u3 = await login(newEmail, 'Password123');
check('login returns accessToken + user', admin.status === 200 && !!admin.body.accessToken && admin.body.user.role === 'ADMIN' && !('passwordHash' in admin.body.user));
check('new user can log in', u3.status === 200);
r = await login('user@example.com', 'wrong');
check('wrong password -> 401', r.status === 401);
r = await call('GET', '/tasks');
check('no token -> 401', r.status === 401);
r = await call('GET', '/tasks', 'garbage.token.here');
check('invalid token -> 401', r.status === 401);
const A = admin.body.accessToken, U1 = u1.body.accessToken, U2 = u2.body.accessToken, U3 = u3.body.accessToken;
r = await call('GET', '/auth/me', U1);
check('/auth/me', r.status === 200 && r.body.email === 'user@example.com');

console.log('# 3 Visibility');
r = await call('GET', '/tasks?limit=100', A);
const adminTotal = r.body.total;
check('ADMIN sees all 10 seeded tasks', adminTotal === 10, 'total=' + adminTotal);
r = await call('GET', '/tasks?limit=100', U1);
check('USER sees only own/assigned', r.body.items.every((t) => t.createdBy === u1.body.user.id || t.assignedTo === u1.body.user.id) && r.body.total > 0 && r.body.total < adminTotal, 'total=' + r.body.total);
r = await call('GET', '/tasks', U3);
check('new USER sees 0 tasks', r.body.total === 0);

console.log('# 4 Create');
r = await call('POST', '/tasks', U1, { title: '  Test task  ', priority: 'HIGH', assignedTo: u2.body.user.id, dueDate: '2030-01-01' });
const created = r.body;
check('create 201-like, status TODO, createdBy from JWT', r.status === 201 && created.status === 'TODO' && created.createdBy === u1.body.user.id && created.title === 'Test task', JSON.stringify(r));
r = await call('POST', '/tasks', U1, { title: 'Spoof', createdBy: 1 });
check('createdBy in body rejected -> 400', r.status === 400);
r = await call('POST', '/tasks', U1, { description: 'no title' });
check('missing title -> 400', r.status === 400);
r = await call('POST', '/tasks', U1, { title: '   ' });
check('blank title -> 400', r.status === 400);
r = await call('POST', '/tasks', U1, { title: 'x', assignedTo: 99999 });
check('unknown assignee -> 400', r.status === 400);
r = await call('POST', '/tasks', U1, { title: 'x', priority: 'URGENT' });
check('bad priority -> 400', r.status === 400);
const skew = Math.abs(Date.now() - new Date(created.createdAt).getTime());
check('createdAt is correct UTC instant even though MySQL runs at +08', skew < 15000, 'skew ms=' + skew);

console.log('# 5 Authorization');
const id = created.id;
r = await call('GET', `/tasks/${id}`, U3);
check('stranger GET -> 403', r.status === 403);
r = await call('GET', `/tasks/${id}`, U2);
check('assignee GET -> 200, canEdit=false, canChangeStatus=true', r.status === 200 && r.body.permissions.canEdit === false && r.body.permissions.canChangeStatus === true);
r = await call('PATCH', `/tasks/${id}`, U2, { title: 'hacked' });
check('assignee edit -> 403', r.status === 403);
r = await call('PATCH', `/tasks/${id}/status`, U2, { status: 'IN_PROGRESS' });
check('assignee status change -> 200', r.status === 200 && r.body.status === 'IN_PROGRESS');
r = await call('PATCH', `/tasks/${id}/status`, U3, { status: 'DONE' });
check('stranger status change -> 403', r.status === 403);
r = await call('PATCH', `/tasks/${id}/status`, U1, { status: 'NOPE' });
check('bad status -> 400', r.status === 400);
r = await call('PATCH', `/tasks/${id}`, U1, { title: 'Renamed', assignedTo: null, dueDate: null });
check('creator edit + clear assignee/dueDate', r.status === 200 && r.body.title === 'Renamed' && r.body.assignee === null && r.body.dueDate === null, JSON.stringify(r.body));
r = await call('PATCH', `/tasks/${id}`, A, { priority: 'LOW' });
check('ADMIN edits any task', r.status === 200 && r.body.priority === 'LOW');
r = await call('DELETE', `/tasks/${id}`, U2);
check('non-creator delete -> 403', r.status === 403);
r = await call('GET', '/tasks/abc', U1);
check('non-numeric id -> 400', r.status === 400);
r = await call('GET', '/tasks/999999', U1);
check('missing task -> 404', r.status === 404);
r = await call('DELETE', `/tasks/${id}`, U1);
check('creator delete -> 200', r.status === 200);
r = await call('GET', `/tasks/${id}`, A);
check('deleted task -> 404', r.status === 404);

console.log('# 6 Search / filter / sort / pagination');
r = await call('GET', '/tasks?search=audit&limit=100', A);
check('search by title', r.body.items.length === 2 && r.body.items.every((t) => /audit/i.test(t.title)), r.body.items.map((t) => t.title).join('|'));
r = await call('GET', '/tasks?status=DONE&limit=100', A);
check('filter status', r.body.total === 3 && r.body.items.every((t) => t.status === 'DONE'), 'total=' + r.body.total);
r = await call('GET', '/tasks?priority=HIGH&limit=100', A);
check('filter priority', r.body.items.length > 0 && r.body.items.every((t) => t.priority === 'HIGH'));
r = await call('GET', `/tasks?assignedTo=${u2.body.user.id}&limit=100`, A);
check('filter assignee', r.body.items.length > 0 && r.body.items.every((t) => t.assignedTo === u2.body.user.id));
r = await call('GET', '/tasks?sortBy=priority&order=DESC&limit=100', A);
const rank = { LOW: 0, MEDIUM: 1, HIGH: 2 };
check('sort by priority DESC (HIGH first)', r.body.items.every((t, i, a) => i === 0 || rank[a[i - 1].priority] >= rank[t.priority]), r.body.items.map((t) => t.priority).join(','));
r = await call('GET', '/tasks?sortBy=dueDate&order=ASC&limit=100', A);
const dues = r.body.items.map((t) => t.dueDate);
const firstNull = dues.findIndex((d) => d === null);
check('sort by dueDate ASC, nulls last', r.status === 200 && dues.slice(0, firstNull === -1 ? dues.length : firstNull).every((d, i, a) => i === 0 || new Date(a[i - 1]) <= new Date(d)) && (firstNull === -1 || dues.slice(firstNull).every((d) => d === null)), JSON.stringify(dues));
r = await call('GET', '/tasks?sortBy=title&order=ASC&limit=100', A);
check('sort by title ASC', r.status === 200 && r.body.items.every((t, i, a) => i === 0 || a[i - 1].title.toLowerCase() <= t.title.toLowerCase()));
r = await call('GET', '/tasks?limit=3&page=2&sortBy=createdAt&order=ASC', A);
check('pagination page 2 of 10 items, limit 3', r.body.items.length === 3 && r.body.total === 10 && r.body.totalPages === 4 && r.body.page === 2, JSON.stringify({ n: r.body.items.length, t: r.body.total, tp: r.body.totalPages }));
r = await call('GET', '/tasks?limit=3&page=4', A);
check('last page has 1 item', r.body.items.length === 1);
r = await call('GET', '/tasks?overdue=true&limit=100', A);
check('overdue filter (unfinished, past due)', r.body.items.length === 1 && r.body.items[0].isOverdue === true, JSON.stringify(r.body.items.map((t) => t.title)));
r = await call('GET', '/tasks?limit=1000', A);
check('limit > 100 -> 400', r.status === 400);
r = await call('GET', '/tasks?search=100%25', A);
check('LIKE wildcards are escaped', r.status === 200 && r.body.total === 0);

console.log('# 7 Dashboard');
r = await call('GET', '/tasks/stats', A);
const s = r.body;
check('ADMIN stats from DB: total=10 todo=4 in_progress=3 done=3 overdue=1', s.total === 10 && s.todo + s.inProgress + s.done === s.total && s.done === 3 && s.overdue === 1, JSON.stringify(s));
r = await call('GET', '/tasks/stats', U1);
const list1 = await call('GET', '/tasks?limit=100', U1);
check('USER stats are scoped to own tasks', r.body.total === list1.body.total && r.body.total < 10, JSON.stringify(r.body));
r = await call('GET', '/tasks/stats', U3);
check('empty user stats are zeros', r.body.total === 0 && r.body.overdue === 0);

console.log('# 8 Users');
r = await call('GET', '/users', U1);
check('USER GET /users -> 403', r.status === 403);
r = await call('GET', '/users', A);
check('ADMIN GET /users, no password hash', r.status === 200 && r.body.length >= 4 && !JSON.stringify(r.body).toLowerCase().includes('hash'));
r = await call('GET', '/users/assignees', U1);
check('assignees: only id + name', r.status === 200 && r.body.every((u) => Object.keys(u).sort().join() === 'id,name'));
r = await call('GET', `/users/${admin.body.user.id}`, U1);
check('USER GET other user -> 403', r.status === 403);
r = await call('GET', `/users/${u1.body.user.id}`, U1);
check('USER GET self -> 200', r.status === 200);
r = await call('PATCH', `/users/${u3.body.user.id}/role`, U1, { role: 'ADMIN' });
check('USER cannot change role -> 403', r.status === 403);
r = await call('PATCH', `/users/${admin.body.user.id}/role`, A, { role: 'USER' });
check('ADMIN cannot demote self -> 400', r.status === 400);
r = await call('PATCH', `/users/${u3.body.user.id}/role`, A, { role: 'SUPER' });
check('bad role -> 400', r.status === 400);
r = await call('PATCH', `/users/${u3.body.user.id}/role`, A, { role: 'ADMIN' });
check('ADMIN promotes user', r.status === 200 && r.body.role === 'ADMIN');
r = await call('GET', '/users', U3);
check('role change applies on the existing token immediately', r.status === 200);
r = await call('PATCH', `/users/${u3.body.user.id}/role`, A, { role: 'USER' });
check('ADMIN demotes again', r.status === 200 && r.body.role === 'USER');
r = await call('PATCH', '/users/99999/role', A, { role: 'USER' });
check('role of unknown user -> 404', r.status === 404);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
