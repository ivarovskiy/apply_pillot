import { Icon } from './Icon';

export interface Step {
  id: string;
  label: string;
  state: 'done' | 'current' | 'todo';
}

export function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="stepper" data-testid="journey-stepper">
      {steps.map((step, index) => (
        <li key={step.id} className={`step step-${step.state}`}>
          <span className="step-marker" aria-hidden="true">
            {step.state === 'done' ? <Icon name="check" size={14} /> : index + 1}
          </span>
          <span className="step-label">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
