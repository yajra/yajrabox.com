// Store only public fields needed by project cards. Token and full API responses stay on the builder.
export async function fetchProject(name, token) {
    const response = await fetch(`https://api.github.com/repos/yajra/${name}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status} for ${name}`);
    const repo = await response.json();
    return {
        name: repo.name,
        description: repo.description,
        avatar: repo.owner.avatar_url,
        stars: repo.stargazers_count,
        issues: repo.open_issues_count,
        forks: repo.forks_count,
    };
}

export async function loadProjects(snapshot, token, previousUrl) {
    const queue = [...snapshot];
    const projects = [];
    let previous;
    async function previousBuild() {
        if (!previousUrl) return [];
        try {
            const response = await fetch(previousUrl, { signal: AbortSignal.timeout(5000) });
            if (response.ok) {
                const data = await response.json();
                if (Array.isArray(data)) return data;
            }
        } catch {
            // The checked-in snapshot also supports offline builds and the initial deployment.
        }
        return [];
    }
    async function worker() {
        while (queue.length) {
            const project = queue.shift();
            try {
                projects.push(await fetchProject(project.name, token));
            } catch (error) {
                console.warn(`Using cached data for ${project.name}: ${error.message}`);
                previous ??= previousBuild();
                const cached = (await previous).find(item => item.name === project.name);
                projects.push(cached || project);
            }
        }
    }
    await Promise.all(Array.from({ length: 3 }, worker));
    return projects.sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));
}
