import { create } from 'zustand';
import { v4 as uuid } from 'uuid';
import type { ChatMessage, ChatArtifact, ReasoningStep, Citation, ChatState } from './types';
import { useDashboardStore } from './dashboardStore';

interface ChatActions {
  toggleChat: () => void;
  addMessage: (role: 'user' | 'assistant', content: string) => string;
  updateMessage: (id: string, content: string) => void;
  appendToMessage: (id: string, chunk: string) => void;
  setMessageStreaming: (id: string, streaming: boolean) => void;
  addArtifactToMessage: (messageId: string, artifact: Omit<ChatArtifact, 'id'>) => void;
  addReasoningStep: (messageId: string, step: ReasoningStep) => void;
  addCitations: (messageId: string, citations: Citation[]) => void;
  setLoading: (loading: boolean) => void;
  setActiveWidgets: (widgetIds: string[]) => void;
  clearMessages: () => void;
  getContextForAI: () => AIContext;
}

export interface AIContext {
  messages: Array<{ role: string; content: string }>;
  widgets: Array<{
    id: string;
    type: string;
    title: string;
    parameters: Record<string, unknown>;
    data: unknown;
  }>;
  globalTicker: string;
}

export const useChatStore = create<ChatState & ChatActions>((set, get) => ({
  messages: [],
  isOpen: false,
  isLoading: false,
  activeWidgetIds: [],

  toggleChat: () => {
    set((state) => ({ isOpen: !state.isOpen }));
  },

  addMessage: (role, content) => {
    const id = uuid();
    const message: ChatMessage = {
      id,
      role,
      content,
      timestamp: new Date().toISOString(),
      artifacts: [],
      reasoning: [],
      citations: [],
      isStreaming: role === 'assistant',
    };

    set((state) => ({
      messages: [...state.messages, message],
    }));

    return id;
  },

  updateMessage: (id, content) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, content } : m
      ),
    }));
  },

  appendToMessage: (id, chunk) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, content: m.content + chunk } : m
      ),
    }));
  },

  setMessageStreaming: (id, streaming) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === id ? { ...m, isStreaming: streaming } : m
      ),
    }));
  },

  addArtifactToMessage: (messageId, artifact) => {
    const newArtifact: ChatArtifact = {
      ...artifact,
      id: uuid(),
    };

    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId
          ? { ...m, artifacts: [...(m.artifacts || []), newArtifact] }
          : m
      ),
    }));
  },

  addReasoningStep: (messageId, step) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId
          ? { ...m, reasoning: [...(m.reasoning || []), step] }
          : m
      ),
    }));
  },

  addCitations: (messageId, citations) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId
          ? { ...m, citations: [...(m.citations || []), ...citations] }
          : m
      ),
    }));
  },

  setLoading: (loading) => {
    set({ isLoading: loading });
  },

  setActiveWidgets: (widgetIds) => {
    set({ activeWidgetIds: widgetIds });
  },

  clearMessages: () => {
    set({ messages: [] });
  },

  getContextForAI: () => {
    const chatState = get();
    const dashboardState = useDashboardStore.getState();

    const relevantWidgetIds = chatState.activeWidgetIds.length > 0
      ? chatState.activeWidgetIds
      : Object.keys(dashboardState.widgets);

    return {
      messages: chatState.messages.map((m) => ({
        role: m.role === 'user' ? 'human' : 'ai',
        content: m.content,
      })),
      widgets: relevantWidgetIds.map((id) => {
        const widget = dashboardState.widgets[id];
        if (!widget) return null;
        return {
          id: widget.id,
          type: widget.type,
          title: widget.title,
          parameters: Object.fromEntries(
            Object.entries(widget.parameters).map(([k, v]) => [k, v.value])
          ),
          data: widget.data,
        };
      }).filter(Boolean) as AIContext['widgets'],
      globalTicker: dashboardState.globalTicker,
    };
  },
}));
