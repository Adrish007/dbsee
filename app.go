package main

import (
	"context"
	"os"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// App struct
type App struct {
	ctx context.Context
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

// startup is called when the app starts. The context is saved
// so we can call the runtime methods
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

func (a *App) OpenDBC() (map[string]string, error) {
	path, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Open DBC File",
		Filters: []runtime.FileFilter{
			{DisplayName: "DBC Files (*.dbc)", Pattern: "*.dbc"},
		},
	})
	if err != nil || path == "" {
		return nil, err
	}
	content, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	return map[string]string{"path": path, "content": string(content)}, nil
}

func (a *App) SaveDBC(path string, content string) error {
	return os.WriteFile(path, []byte(content), 0644)
}
