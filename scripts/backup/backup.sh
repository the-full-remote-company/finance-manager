#!/bin/bash
#
# The daily encrypted copy of the online database (feature 012, FR-009, FR-011).
#
# `pnpm backup:install` puts this file next to the copies, and macOS starts it
# there every hour and after the login. It makes a copy if the last one is a day
# old. So a missed copy follows as soon as the Mac and Docker are running.
#
#   backup.sh         makes a copy if one is due, messages in last-attempt.log
#   backup.sh --now   makes a copy in any case, messages in the terminal
#
# It is written for the old bash 3.2 of macOS and needs no Node.js, so that an
# update of Node.js or a change in the repository cannot stop the copies.

set -o pipefail
umask 077

# launchd knows only the folders of the system.
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin"

# The same image as in docker-compose.yml. A test compares them.
IMAGE="postgres:17-alpine"
CONTAINER="${BACKUP_DATABASE_CONTAINER:-finance-db}"

folder="$(cd "$(dirname "$0")" && pwd)"
copies="$folder/copies"
recipient="$folder/recipient.txt"
notice="$folder/last-notice"
partial="$copies/.unfinished"

# In minutes, because find counts whole days differently on every system.
COPY_IS_DUE=1380  # 23 hours, so that the time of day does not move on
COPY_IS_LATE=10080 # 7 days
COPY_EXPIRES=43200 # 30 days
NOTICE_AGAIN=1440  # 1 day

copy_younger_than() {
  [ -n "$(find "$copies" -name 'finance-manager-*.dump.age' -mmin "-$1")" ]
}

wait_for_docker() {
  local tries="$1"
  until docker info > /dev/null 2>&1; do
    tries=$((tries - 1))
    if [ "$tries" -le 0 ]; then return 1; fi
    sleep 10
  done
}

make_copy() {
  local address
  address="$(security find-generic-password -s finance-manager-backup -a database -w)"
  if [ -z "$address" ]; then
    echo "The address of the database is not in the keychain. Run: pnpm backup:install"
    return 1
  fi

  # A local database is reached through its container. Every other address needs
  # a certificate that the system in the container trusts.
  local connection
  case "$address" in
    *@localhost:* | *@localhost/* | *@127.0.0.1:* | *@127.0.0.1/*)
      connection=(--network "container:$CONTAINER")
      ;;
    *)
      connection=(-e PGSSLROOTCERT=system -e PGCONNECT_TIMEOUT=60)
      ;;
  esac

  if ! wait_for_docker "$1"; then
    echo "Docker is not running."
    return 1
  fi

  # The address goes through a pipe, so that it is in no list of processes on
  # the Mac and in no description of the container. Nothing touches the disk
  # before `age` has encrypted it.
  # shellcheck disable=SC2016 # the shell in the container reads the address
  printf '%s\n' "$address" |
    docker run --rm --init -i "${connection[@]}" "$IMAGE" sh -c \
      'IFS= read -r address; exec pg_dump --format=custom --no-password --dbname="$address"' |
    only_a_dump |
    age -e -R "$recipient" -o "$partial"
}

# Passes a dump on, which always begins with these letters, and fails otherwise.
only_a_dump() {
  local start
  IFS= read -r -n 5 start
  [ "$start" = PGDMP ] && printf '%s' "$start" && cat
}

# Runs the copy, but never longer than the limit. Otherwise one that hangs would
# stop all later ones. Each part is a group of processes that ends as a whole.
set -m
job=""
limit=""
end_all() {
  if [ -n "$job" ]; then kill -- "-$job" 2> /dev/null; fi
  if [ -n "$limit" ]; then kill -- "-$limit" 2> /dev/null; fi
  job=""
  limit=""
}
trap end_all EXIT

make_copy_in_time() {
  make_copy "$1" < /dev/null &
  job=$!
  (
    sleep "${BACKUP_LIMIT_SECONDS:-1800}"
    kill -- "-$job"
  ) < /dev/null > /dev/null 2>&1 &
  limit=$!
  disown "$limit" # no message when it ends
  wait "$job"
  local result=$?
  end_all
  return $result
}

finish_copy() {
  mv "$partial" "$copies/finance-manager-$(date -u +%Y-%m-%dT%H%M%SZ).dump.age" || return 1
  # Only now: an old copy is better than none (FR-011).
  find "$copies" -name 'finance-manager-*.dump.age' -mmin "+$COPY_EXPIRES" -delete
}

copy() {
  rm -f "$partial"
  if make_copy_in_time "$1" && finish_copy; then
    echo "The copy is saved and encrypted."
    return 0
  fi
  rm -f "$partial"
  echo "No copy was made. The old ones are still there."
  return 1
}

if [ "$1" = "--now" ]; then
  copy 1
  exit $?
fi

if copy_younger_than "$COPY_IS_DUE"; then exit 0; fi

exec > "$folder/last-attempt.log" 2>&1
date
if copy "${BACKUP_DOCKER_TRIES:-12}"; then exit 0; fi

# Without any copy, the time counts from the installation.
if ! copy_younger_than "$COPY_IS_LATE" &&
  [ -n "$(find "$recipient" -mmin "+$COPY_IS_LATE")" ] &&
  [ -z "$(find "$notice" -mmin "-$NOTICE_AGAIN" 2> /dev/null)" ]; then
  osascript -e 'display notification "The last copy of the online database is older than 7 days. Start Docker, or run: pnpm backup:now" with title "Finance Manager: no copy" sound name "Basso"'
  touch "$notice"
fi
exit 1
