package releases

allow := [input.role, startswith(input.action, "release:")] == ["maintainer", true]
