# Root dev loop for this multi-game repository.
#
# Each top-level directory is a standalone Godot project. Games that ship
# their own Makefile (currently tanks-arena) own their dev loop there;
# `make check` at the repository root delegates to every such project so the
# configured root-level validation runs the same CI-identical gate as the
# project's own `make check` (headless import + Web export).

PROJECTS := $(sort $(patsubst %/,%,$(dir $(wildcard */Makefile))))

.PHONY: check $(PROJECTS)

## check: run `make check` in every project that provides its own Makefile
check:
	@set -e; for project in $(PROJECTS); do \
		echo "==> $(MAKE) -C $$project check"; \
		$(MAKE) -C $$project check; \
	done

## <project>: shorthand for `make -C <project> check`
$(PROJECTS):
	$(MAKE) -C $@ check
