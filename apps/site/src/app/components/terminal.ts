import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CopyButton } from '../copy-button';

export interface TerminalStep {
  /** A command, copied and shown after a prompt. */
  readonly command?: string;
  /** What is done by hand between two commands. */
  readonly note?: string;
  /** Lines the command really prints. */
  readonly output?: string;
}

/** A terminal session. The copy button takes the commands only; long lines wrap, so nothing hides behind a scrollbar. */
@Component({
  selector: 'app-terminal',
  imports: [CopyButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <div class="overflow-hidden rounded-xl border border-border bg-muted">
      <div class="flex items-center justify-between gap-3 border-b border-border px-4 py-2">
        <span class="font-mono text-xs text-muted-foreground">Terminal</span>
        <app-copy-button [text]="commands()" label="commands" announcement="Commands copied to the clipboard." />
      </div>
      <div class="terminal-body">
        @for (step of steps(); track $index) {
          @if (step.command) {
            <p class="terminal-command"><span aria-hidden="true">$ </span><code>{{ step.command }}</code></p>
          }
          @if (step.note) {
            <p class="terminal-note"># {{ step.note }}</p>
          }
          @if (step.output) {
            <pre class="terminal-output">{{ step.output }}</pre>
          }
        }
      </div>
    </div>
  `,
})
export class Terminal {
  readonly steps = input.required<readonly TerminalStep[]>();
  protected readonly commands = computed(() =>
    this.steps()
      .flatMap((step) => step.command ?? [])
      .join('\n'),
  );
}
