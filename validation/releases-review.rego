package releases

import rego.v1

default allow := false

allow if {
    startswith(input.action, "release:")
    input.role == "maintainer"
}
