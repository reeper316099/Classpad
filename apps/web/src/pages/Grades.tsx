import { useNavigate, useParams } from 'react-router-dom';
import { GradesWorkspace } from '../components/GradesWorkspace.js';
import { Empty, PageHead, classStyle } from '../components/ui.js';
import { useDialogs } from '../lib/dialogs.js';
import { useClasses, useSelectedSemester } from '../lib/hooks.js';

export function GradesPage() {
  const { classId } = useParams();
  const nav = useNavigate();
  const dialogs = useDialogs();
  const { semester } = useSelectedSemester();
  const { data: classes = [] } = useClasses();
  const list = classes.filter((c) => c.semesterId === semester?.id);
  const current = classes.find((c) => c.id === classId) ?? list[0];
  if (!current)
    return (
      <Empty
        icon="grades"
        title="No classes to grade yet"
        action={
          <button className="btn primary" onClick={() => dialogs.openClass()}>
            Add a class
          </button>
        }
      >
        The grade tools work per class. Add a class and a few weighted assignments to get started.
      </Empty>
    );
  return (
    <>
      <PageHead
        title="Grades"
        sub="Current grade, what-if, what you need, and every step of the math"
      />
      <div className="chips" role="group" aria-label="Class">
        {list.map((c) => (
          <button
            key={c.id}
            className="chip-btn"
            aria-pressed={c.id === current.id}
            onClick={() => nav(`/grades/${c.id}`)}
          >
            <span className="dot" style={classStyle(c.color)} /> {c.name}
          </button>
        ))}
      </div>
      <GradesWorkspace classId={current.id} />
    </>
  );
}
