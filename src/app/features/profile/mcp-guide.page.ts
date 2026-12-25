import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { MCP_URL } from './mcp-url';

@Component({
  selector: 'mc-mcp-guide',
  imports: [IonContent, RouterLink],
  templateUrl: './mcp-guide.page.html',
  styleUrl: './mcp-guide.page.scss',
})
export class McpGuidePage {
  readonly assistants = ['Claude', 'ChatGPT', 'Codex'] as const;
  readonly assistant = signal<typeof this.assistants[number]>('Claude');
  readonly url = MCP_URL;
  readonly add = 'codex mcp add mercacount --url ' + MCP_URL;
  readonly login = 'codex mcp login mercacount';
  readonly feedback = signal('');
  readonly docs = {
    Claude: 'https://support.claude.com/en/articles/11176164',
    ChatGPT: 'https://developers.openai.com/plugins/deploy/connect-chatgpt',
    Codex: 'https://developers.openai.com/codex/mcp',
  };

  async copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      this.feedback.set(value === this.url ? 'URL copiada' : 'Comando copiado');
    } catch {
      this.feedback.set('Selecciona el texto y cópialo manualmente.');
    }
  }
}
