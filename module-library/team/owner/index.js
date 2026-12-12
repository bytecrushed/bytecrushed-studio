import { getTeamData, saveTeamData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getTeamData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Team & Leadership</h1><p class="bc-muted">Manage team members, roles, bios, and portrait image slots.</p></div>
    <div class="bc-panel">
      <form id="bc-team-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Members</strong><button type="button" id="bc-add-tm" class="bc-btn bc-btn-outline">+ Add Member</button>
        </div>
        <div id="bc-tm-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-tm-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        let members = ${JSON.stringify(d.members || [])};
        const el = document.getElementById('bc-tm-list');
        function render(){ el.innerHTML = members.map((m, idx) => \`<div style="display:grid; grid-template-columns:1fr 1fr 1.5fr 1fr auto; gap:0.5rem;"><input type="text" class="bc-input" value="\${(m.name||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="name" placeholder="Name" /><input type="text" class="bc-input" value="\${(m.role||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="role" placeholder="Role" /><input type="text" class="bc-input" value="\${(m.bio||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="bio" placeholder="Bio" /><input type="text" class="bc-input" value="\${(m.portrait?.url||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="url" placeholder="Portrait URL" /><button type="button" class="bc-btn bc-btn-danger" data-d="\${idx}">×</button></div>\`).join(''); }
        el.addEventListener('input', e => { const i=Number(e.target.dataset.i), f=e.target.dataset.f; if(!f)return; if(f==='url'){ members[i].portrait=members[i].portrait||{url:'',alt:''}; members[i].portrait.url=e.target.value; } else members[i][f]=e.target.value; });
        el.addEventListener('click', e => { if(e.target.dataset.d!==undefined){ members.splice(Number(e.target.dataset.d),1); render(); }});
        document.getElementById('bc-add-tm').addEventListener('click', () => { members.push({ name: 'New Member', role: 'Role', bio: 'Lorem ipsum.', portrait: { url: '', alt: '' } }); render(); });
        document.getElementById('bc-team-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/team', 'POST', { ...Object.fromEntries(fd.entries()), members });
          document.getElementById('bc-tm-st').textContent = 'Saved!';
        });
        render();
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getTeamData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveTeamData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
