import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useMcp } from '../context/McpContext';
import { useApi } from '../hooks/useApi';
import type { Skill } from '../types/index';

export default function SkillsPanel() {
  const { dispatch } = useMcp();
  const api = useApi();
  const [allSkills, setAllSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [skillName, setSkillName] = useState('');

  const mySkills = allSkills.filter(s => s.assigned_to_me);

  async function fetchSkills() {
    setLoading(true);
    setError(null);
    const result = await api.listSkills();
    if (result.error) {
      setError('Failed to load skills');
    } else {
      setAllSkills(result.skills);
      dispatch({ type: 'SET_SKILLS', skills: result.skills });
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchSkills();
  }, []);

  async function handleAdd() {
    const name = skillName.trim();
    if (!name || saving) return;

    setSaving(true);
    // CRITICAL: set_skills REPLACES all assignments, not additive
    const fullList = [
      ...mySkills.map(s => ({ name: s.name, description: s.description })),
      { name, description: name },
    ];
    const result = await api.setSkills(fullList);
    if (result.error) {
      setError(result.error);
    } else {
      setSkillName('');
      await fetchSkills();
    }
    setSaving(false);
  }

  async function handleRemove(skillNameToRemove: string) {
    if (saving) return;

    setSaving(true);
    setRemoveError(null);
    // CRITICAL: Same replacement logic -- filter out the skill, send remaining
    const remainingSkills = mySkills
      .filter(s => s.name !== skillNameToRemove)
      .map(s => ({ name: s.name, description: s.description }));
    const result = await api.setSkills(remainingSkills);
    if (result.error) {
      setRemoveError('Failed to remove skill');
      setTimeout(() => setRemoveError(null), 5000);
    } else {
      await fetchSkills();
    }
    setSaving(false);
  }

  return (
    <div>
      {/* My Skills section */}
      <div className="border-t border-border my-2" />
      <div className="px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Skills</div>

      {loading && <p className="text-xs text-muted-foreground animate-pulse px-4">Loading skills...</p>}
      {error && (
        <p className="text-xs text-destructive px-4">
          {error} &mdash;{' '}
          <button className="text-primary hover:text-primary/80 underline" onClick={fetchSkills}>retry</button>
        </p>
      )}

      {!loading && !error && mySkills.length === 0 && (
        <p className="text-xs text-muted-foreground italic px-4">No skills assigned</p>
      )}

      {mySkills.length > 0 && (
        <div className="px-4 flex flex-wrap gap-1">
          {mySkills.map(skill => (
            <span
              key={skill.name}
              className={`inline-flex items-center gap-1 bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded-md ${saving ? 'opacity-50' : ''}`}
            >
              {skill.name}
              <button
                className="text-muted-foreground hover:text-destructive transition-colors"
                aria-label={`Remove skill ${skill.name}`}
                onClick={() => handleRemove(skill.name)}
                disabled={saving}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      {removeError && (
        <p className="text-xs text-destructive px-4 mt-1">
          {removeError} &mdash;{' '}
          <button className="text-primary hover:text-primary/80 underline" onClick={fetchSkills}>retry</button>
        </p>
      )}

      {/* Add skill input */}
      <div className="flex items-center gap-2 px-4 mt-2">
        <input
          className="flex-1 text-xs px-2 py-1 border border-border rounded-md bg-background focus:ring-2 focus:ring-ring focus:border-ring"
          placeholder="Add skill..."
          value={skillName}
          onChange={e => setSkillName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && skillName.trim() && handleAdd()}
          disabled={saving}
        />
        <button
          className="text-xs font-medium text-primary-foreground bg-primary px-3 py-1 rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={handleAdd}
          disabled={!skillName.trim() || saving}
        >
          Add Skill
        </button>
      </div>

      {/* All Skills section */}
      <div className="border-t border-border my-2" />
      <div className="px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">All Skills</div>

      {allSkills.length === 0 && !loading && (
        <p className="text-xs text-muted-foreground italic px-4">No skills available</p>
      )}

      <div className="px-4 flex flex-col">
        {allSkills.map(skill => (
          <span key={skill.name} className="text-xs text-muted-foreground py-1 px-2">{skill.name}</span>
        ))}
      </div>
    </div>
  );
}
