// Only public card fields leave the builder. Never forward the GitHub token to the site.
async function previousBuild(url) {
    if (!url) return [];
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (response.ok) {
            const data = await response.json();
            if (Array.isArray(data)) return data;
        }
    } catch {
        // Offline and first builds can use the checked-in snapshot.
    }
    return [];
}

export async function loadProjects(snapshot, token, previousUrl) {
    const missing = new Set(snapshot.map(project => project.name));
    const projects = [];
    // Fetch a page of public repositories at a time instead of consuming a request per card.
    for (let page = 1; missing.size; page++) {
        try {
            const response = await fetch(`https://api.github.com/users/yajra/repos?type=owner&per_page=100&sort=full_name&page=${page}`, {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                signal: AbortSignal.timeout(8000),
            });
            if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
            const repos = await response.json();
            for (const repo of repos) {
                if (repo.private || !missing.has(repo.name)) continue;
                projects.push({
                    name: repo.name,
                    description: repo.description,
                    avatar: repo.owner.avatar_url,
                    stars: repo.stargazers_count,
                    issues: repo.open_issues_count,
                    forks: repo.forks_count,
                });
                missing.delete(repo.name);
            }
            if (!repos.length || !response.headers.get('link')?.includes('rel="next"')) break;
        } catch (error) {
            console.warn(`Unable to refresh GitHub projects: ${error.message}`);
            break;
        }
    }

    if (missing.size) {
        console.warn(`Using saved project data for ${[...missing].join(', ')}`);
        const cached = await previousBuild(previousUrl);
        for (const project of snapshot) {
            if (!missing.has(project.name)) continue;
            projects.push(cached.find(item => item?.name === project.name) || project);
        }
    }
    return projects.sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));
}
